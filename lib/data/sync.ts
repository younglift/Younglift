'use client';
// Phase 1 (2026-12-08): keeps a signed-in buyer's own data (taste, preferences, follows, saves, boards, bag) in Supabase.
// How it works:
// - The data layer (./mock) keeps working in memory as before; this file loads the account's data into it on sign-in
//   and sends every local change to Supabase (tables in supabase/migrations/0001 + 0002, own rows only by RLS).
// - Until the first load is done, every data function waits (gate), so nothing is shown or written from the wrong data.
// - Changes are kept on this device first (localStorage, per account) and retried until the server has them.
//   Next time they are merged three-way (ancestor / this device / server), so two devices don't overwrite each other.
// - Nothing here runs without Supabase keys (local dev, QA): then the demo works exactly as before.
import { onAuth, type AuthUser } from '@/lib/auth';
import { supabase } from '@/lib/auth/supabase';
import { _anonPersonal, _applyPersonal, _chatsStale, _clearAnonCart, _live, _loadChats, _onChange, _personal, _setAccount, _setCatalog, _setGate } from './mock';
import { fetchCatalog } from './catalog';
import { type Personal, type Plan, addAnonCart, emptyPersonal, isBlank, merge3, normPersonal, normPrefs, normTaste, normVariant, plan, planIsEmpty } from './personal';

const GATE_MS = 6000;          // never block the app longer than this, even offline
const PUSH_DELAY_MS = 250;     // group quick taps into one round trip
const REFRESH_MS = 30000;      // re-read from the server when the tab comes back, at most this often
const cacheKey = (uid: string) => `uplift-acct-v1-${uid}`;

type Cache = { base: Personal | null; local: Personal };
let uid: string | null = null;
let gen = 0;                   // bumps on every account switch; late answers for an old account are dropped
let server: Personal | null = null;   // what the server has, as far as we know (null = not loaded yet this session)
let ancestor: Personal = emptyPersonal();
let pushing = false, pulling = false, again = false;
let pushTimer: ReturnType<typeof setTimeout> | undefined, retryTimer: ReturnType<typeof setTimeout> | undefined;
let failures = 0, lastPull = 0;

const errorListeners = new Set<(failing: boolean) => void>();
/** UI: told when saving to the account keeps failing (and when it works again). */
export function onSyncProblem(fn: (failing: boolean) => void) { errorListeners.add(fn); return () => { errorListeners.delete(fn); }; }
const report = (failing: boolean) => errorListeners.forEach((f) => f(failing));

function readCache(id: string): Cache | null {
  try { const raw = localStorage.getItem(cacheKey(id)); if (!raw) return null; const c = JSON.parse(raw); return { base: c.base ? normPersonal(c.base) : null, local: normPersonal(c.local) }; } catch { return null; }
}
function writeCache() {
  if (!uid) return;
  try { localStorage.setItem(cacheKey(uid), JSON.stringify({ base: server ?? ancestor, local: _personal() })); } catch { /* full or blocked */ }
}

const identity = (u: AuthUser) => ({ id: u.id, email: u.email, name: u.firstName || u.email.split('@')[0], since: u.createdAt });

// ---------- server I/O ----------

async function fetchServer(id: string): Promise<Personal> {
  const sb = await supabase(); if (!sb) throw new Error('no supabase');
  const [p, f, s, b, bi, bag] = await Promise.all([
    sb.from('profiles').select('taste, prefs').eq('id', id).maybeSingle(),
    sb.from('follows').select('maker_id').eq('user_id', id).order('created_at', { ascending: true }),
    sb.from('saves').select('product_id').eq('user_id', id).order('created_at', { ascending: false }),
    sb.from('boards').select('id, name').eq('user_id', id).order('created_at', { ascending: true }),
    sb.from('board_items').select('board_id, product_id').order('created_at', { ascending: false }),
    sb.from('bag_items').select('product_id, variant, qty').eq('user_id', id).order('created_at', { ascending: true }),
  ]);
  const err = p.error || f.error || s.error || b.error || bi.error || bag.error;
  if (err) throw err;
  const items = (bi.data ?? []) as { board_id: string; product_id: string }[];
  return normPersonal({
    taste: normTaste(p.data?.taste), prefs: normPrefs(p.data?.prefs),
    follows: (f.data ?? []).map((r) => r.maker_id), saves: (s.data ?? []).map((r) => r.product_id),
    boards: (b.data ?? []).map((r) => ({ id: r.id, name: r.name, productIds: items.filter((i) => i.board_id === r.id).map((i) => i.product_id) })),
    bag: (bag.data ?? []).map((r) => ({ productId: r.product_id, qty: r.qty, variant: normVariant(r.variant) })),
  });
}

/** Every step is safe to repeat (upserts that ignore duplicates, deletes of what may already be gone), so a retry after a half-done push is fine. */
async function send(id: string, p: Plan) {
  const sb = await supabase(); if (!sb) throw new Error('no supabase');
  const ok = (r: { error: unknown }) => { if (r.error) throw r.error; };
  if (p.profile) {
    const up = await sb.from('profiles').update({ taste: p.profile.taste, prefs: p.profile.prefs }).eq('id', id).select('id');
    ok(up);
    if (!up.data?.length) ok(await sb.from('profiles').insert({ id, taste: p.profile.taste, prefs: p.profile.prefs }));
  }
  if (p.followDel.length) ok(await sb.from('follows').delete().eq('user_id', id).in('maker_id', p.followDel));
  if (p.followAdd.length) ok(await sb.from('follows').upsert(p.followAdd.map((m) => ({ user_id: id, maker_id: m })), { onConflict: 'user_id,maker_id', ignoreDuplicates: true }));
  if (p.saveDel.length) ok(await sb.from('saves').delete().eq('user_id', id).in('product_id', p.saveDel));
  if (p.saveAdd.length) ok(await sb.from('saves').upsert(p.saveAdd.map((x) => ({ user_id: id, product_id: x.productId, created_at: x.at })), { onConflict: 'user_id,product_id', ignoreDuplicates: true }));
  if (p.boardDel.length) ok(await sb.from('boards').delete().eq('user_id', id).in('id', p.boardDel));
  if (p.boardAdd.length) ok(await sb.from('boards').upsert(p.boardAdd.map((x) => ({ id: x.id, user_id: id, name: x.name, created_at: x.at })), { onConflict: 'id', ignoreDuplicates: true }));
  for (const r of p.boardRename) ok(await sb.from('boards').update({ name: r.name }).eq('user_id', id).eq('id', r.id));
  for (const d of p.itemDel) ok(await sb.from('board_items').delete().eq('board_id', d.boardId).eq('product_id', d.productId));
  if (p.itemAdd.length) ok(await sb.from('board_items').upsert(p.itemAdd.map((x) => ({ board_id: x.boardId, product_id: x.productId, created_at: x.at })), { onConflict: 'board_id,product_id', ignoreDuplicates: true }));
  for (const d of p.bagDel) ok(await sb.from('bag_items').delete().eq('user_id', id).eq('product_id', d.productId).eq('variant', JSON.stringify(d.variant)));
  if (p.bagAdd.length) ok(await sb.from('bag_items').upsert(p.bagAdd.map((x) => ({ user_id: id, product_id: x.productId, variant: x.variant, qty: x.qty, created_at: x.at })), { onConflict: 'user_id,product_id,variant' }));
  if (p.bagQty.length) ok(await sb.from('bag_items').upsert(p.bagQty.map((x) => ({ user_id: id, product_id: x.productId, variant: x.variant, qty: x.qty })), { onConflict: 'user_id,product_id,variant' }));
}

// ---------- pull (load + merge) and push ----------

async function pull(my: number) {
  if (!uid || pulling) return;
  pulling = true;
  try {
    const remote = await fetchServer(uid);
    if (my !== gen) return;
    const local = _personal();
    let merged = merge3(ancestor, local, remote);
    // brand-new account: keep the taste and onboarding the visitor did before signing up
    if (!server && isBlank(remote) && isBlank(ancestor)) {
      const a = _anonPersonal();
      merged = { ...merged, taste: a.taste, prefs: { ...merged.prefs, onboarded: a.prefs.onboarded, hintsSeen: a.prefs.hintsSeen, watchedStories: a.prefs.watchedStories, hiddenMakers: a.prefs.hiddenMakers } };
    }
    // first load after signing in: what the visitor saved or put in the bag while signed out joins the account
    let movedCart = false;
    if (!server) {
      const a = _anonPersonal();
      if (a.saves.length || a.bag.length || a.boards.length) { merged = addAnonCart(merged, a); movedCart = true; }
    }
    server = remote; ancestor = remote; lastPull = Date.now();
    if (JSON.stringify(merged) !== JSON.stringify(local)) _applyPersonal(merged);
    if (movedCart) _clearAnonCart();
    writeCache();
  } finally { if (my === gen) pulling = false; }
  if (my === gen) void push(my);
}

async function push(my = gen) {
  clearTimeout(pushTimer); pushTimer = undefined;
  if (!uid || !server || my !== gen) return;
  if (pushing || pulling) { again = true; return; }
  pushing = true;
  try {
    do {
      again = false;
      const target = _personal();
      const p = plan(server, target);
      if (planIsEmpty(p)) break;
      await send(uid, p);
      if (my !== gen) return;
      server = target; ancestor = target; writeCache();
    } while (again);
    if (failures) { failures = 0; report(false); }
  } catch (e) {
    if (my !== gen) return;
    failures += 1;
    if (failures >= 3) report(true);
    console.warn('[uplift] could not save to your account, will retry', e);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => void push(my), Math.min(60000, 2000 * 2 ** (failures - 1)));
  } finally { if (my === gen) pushing = false; }
  if (again && my === gen) void push(my);
}

function schedulePush() {
  if (!uid) return;
  writeCache();
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void push(gen), PUSH_DELAY_MS);
}

// ---------- catalog (phase 2) ----------

let lastCatalog = 0;
/** Makers and pieces this visitor may see; a signed-in maker's own drafts come with it (RLS). */
async function loadCatalog(my: number) {
  const c = await fetchCatalog(uid ?? undefined);
  if (my !== gen) return;
  _setCatalog(c); lastCatalog = Date.now();
}

// ---------- account switches ----------

function leave() {
  if (!uid) return;
  // Everything already on the server: don't leave this account's data on the device. Unsent changes: keep them for next time.
  const unsent = !server || !planIsEmpty(plan(server, _personal()));
  try { if (unsent) writeCache(); else localStorage.removeItem(cacheKey(uid)); } catch { /* blocked */ }
}

function switchTo(user: AuthUser | null, open: () => void) {
  leave();
  gen += 1; const my = gen;
  clearTimeout(pushTimer); clearTimeout(retryTimer); pushTimer = undefined;
  uid = user?.id ?? null; server = null; failures = 0; pushing = false; pulling = false; again = false;
  const timer = setTimeout(() => { if (my === gen) open(); }, GATE_MS);
  const catalog = loadCatalog(my).catch((e) => { console.warn('[uplift] could not load the catalog, showing the last copy', e); });
  if (!user) {
    ancestor = emptyPersonal(); _setAccount(null);
    void catalog.finally(() => { clearTimeout(timer); if (my === gen) open(); });
    return;
  }
  const cache = readCache(user.id);
  ancestor = cache?.base ?? cache?.local ?? emptyPersonal();
  _setAccount(identity(user), cache?.local ?? emptyPersonal());
  const account = pull(my).catch((e) => {
    console.warn('[uplift] could not load your account data, will retry', e);
    if (my === gen) retryTimer = setTimeout(() => { if (my === gen) void pull(my).catch(() => { /* next focus or change retries */ }); }, 5000);
  });
  void Promise.allSettled([account, catalog]).then(() => {
    clearTimeout(timer);
    if (my !== gen) return;
    open();
    void _loadChats();                                     // messages (phase 3): needs the catalog to know my shop
  });
}

let started = false;
export function startSync() {
  if (started || typeof window === 'undefined' || !_live) return;
  started = true;
  // One gate at a time. Closed until we know who is signed in and their data has loaded; data calls wait on it.
  let release: () => void = () => {};
  let isOpen = true;
  const close = () => { if (!isOpen) return; isOpen = false; _setGate(new Promise<void>((r) => { release = r; })); };
  const open = () => { if (isOpen) return; isOpen = true; release(); };
  close();
  const firstTimeout = setTimeout(open, GATE_MS);          // auth itself never answered
  _onChange(() => { if (uid) schedulePush(); });
  let known = false;
  onAuth(({ ready, user }) => {
    if (!ready) return;
    clearTimeout(firstTimeout);
    const id = user?.id ?? null;
    if (known && id === uid) {                             // same account (token refresh, name saved): just update the name
      if (user) _setAccount(identity(user));
      return;
    }
    known = true;
    close();                                               // nobody acts on the new account before its data is here
    switchTo(user, open);
  });
  const refresh = () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - lastCatalog >= REFRESH_MS) void loadCatalog(gen).catch(() => { /* try again later */ });
    if (uid && _chatsStale()) void _loadChats();
    if (!uid || !server || pushing || pulling || Date.now() - lastPull < REFRESH_MS) return;
    void pull(gen).catch(() => { /* try again later */ });
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (pushTimer) void push(gen); } else refresh(); });
  window.addEventListener('online', () => { if (server) void push(gen); else if (uid) void pull(gen).catch(() => {}); });
  window.addEventListener('pagehide', () => { if (pushTimer) void push(gen); });
}

startSync();
