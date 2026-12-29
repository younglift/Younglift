// Phase 1 sync (2026-12-08): the signed-in buyer's own data. Pure functions only (no browser, no Supabase),
// so they can be unit-tested: scripts/test-personal.mjs.
import type { BagLine, Board, Taste } from '@/lib/types';

export type Address = { fullName: string; phone: string; locker: string; street: string };
export type Notify = { replies: boolean; shipping: boolean; newFromFollowed: boolean };
export type Prefs = {
  profilePhoto: string
  onboarded: boolean; hintsSeen: boolean; address: Address; notify: Notify
  watchedStories: string[]; hiddenMakers: string[]
};
/** Everything that belongs to one buyer. saves and board items are newest first; follows, boards and bag oldest first. */
export type Personal = { taste: Taste; prefs: Prefs; follows: string[]; saves: string[]; boards: Board[]; bag: BagLine[] };

export const emptyTaste = (): Taste => ({ categories: [], styles: [], materials: [] });
export const emptyPrefs = (): Prefs => ({
  profilePhoto: '', onboarded: false, hintsSeen: false,
  address: { fullName: '', phone: '', locker: '', street: '' },
  notify: { replies: true, shipping: true, newFromFollowed: false },
  watchedStories: [], hiddenMakers: [],
});
export const emptyPersonal = (): Personal => ({ taste: emptyTaste(), prefs: emptyPrefs(), follows: [], saves: [], boards: [], bag: [] });

// ---------- normalising anything that comes from storage or the network ----------

const strs = (x: unknown, max = 500): string[] =>
  Array.isArray(x) ? Array.from(new Set(x.filter((v): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80))).slice(0, max) : [];
const str = (x: unknown, d = '') => (typeof x === 'string' ? x.slice(0, 200) : d);
const bool = (x: unknown, d: boolean) => (typeof x === 'boolean' ? x : d);
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

export function normTaste(x: unknown): Taste {
  const o = obj(x);
  return { categories: strs(o.categories, 20) as Taste['categories'], styles: strs(o.styles, 50), materials: strs(o.materials, 50) };
}
// Keep the private thumbnail small enough to share the 20 kB preferences column.
export const MAX_PHOTO_LENGTH = 10000;
export function profileThumbnail(value: unknown): string {
  return typeof value === 'string' && value.length <= MAX_PHOTO_LENGTH &&
    /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
}

export function normPrefs(x: unknown): Prefs {
  const o = obj(x); const d = emptyPrefs(); const a = obj(o.address); const n = obj(o.notify);
  return {
    profilePhoto: profileThumbnail(o.profilePhoto),
    onboarded: bool(o.onboarded, d.onboarded), hintsSeen: bool(o.hintsSeen, d.hintsSeen),
    address: { fullName: str(a.fullName), phone: str(a.phone), locker: str(a.locker), street: str(a.street) },
    notify: { replies: bool(n.replies, d.notify.replies), shipping: bool(n.shipping, d.notify.shipping), newFromFollowed: bool(n.newFromFollowed, d.notify.newFromFollowed) },
    watchedStories: strs(o.watchedStories), hiddenMakers: strs(o.hiddenMakers),
  };
}
/** Sizes etc. Keys sorted so the same choice always gives the same key (Postgres jsonb also ignores key order). */
export function normVariant(x: unknown): Record<string, string> | undefined {
  const o = obj(x); const keys = Object.keys(o).filter((k) => typeof o[k] === 'string').sort();
  if (!keys.length) return undefined;
  const out: Record<string, string> = {}; keys.forEach((k) => { out[k] = o[k] as string; }); return out;
}
export const lineKey = (l: { productId: string; variant?: Record<string, string> }) => `${l.productId}|${JSON.stringify(normVariant(l.variant) ?? {})}`;

export function normPersonal(x: unknown): Personal {
  const o = obj(x);
  const boards: Board[] = Array.isArray(o.boards) ? o.boards.map(obj).filter((b) => typeof b.id === 'string' && b.id)
    .map((b) => ({ id: b.id as string, name: str(b.name, 'Board').slice(0, 60) || 'Board', productIds: strs(b.productIds) })) : [];
  const seen = new Set<string>(); const bag: BagLine[] = [];
  for (const l of Array.isArray(o.bag) ? o.bag.map(obj) : []) {
    if (typeof l.productId !== 'string' || !l.productId) continue;
    const line: BagLine = { productId: l.productId, qty: Math.max(1, Math.min(10, Math.round(Number(l.qty) || 1))), variant: normVariant(l.variant) };
    const k = lineKey(line); if (seen.has(k)) continue; seen.add(k); bag.push(line);
  }
  return { taste: normTaste(o.taste), prefs: normPrefs(o.prefs), follows: strs(o.follows), saves: strs(o.saves), boards: uniqBy(boards, (b) => b.id), bag };
}
function uniqBy<T>(xs: T[], k: (x: T) => string) { const s = new Set<string>(); return xs.filter((x) => (s.has(k(x)) ? false : (s.add(k(x)), true))); }

// ---------- three-way merge (ancestor, this device, server) ----------

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Ordered id list: server order, minus what this device removed, plus what this device added (at the front if newestFirst). */
function mergeList(base: string[], local: string[], remote: string[], newestFirst: boolean): string[] {
  const b = new Set(base), l = new Set(local), r = new Set(remote);
  const removed = new Set(base.filter((x) => !l.has(x)));
  const added = local.filter((x) => !b.has(x) && !r.has(x));
  const kept = remote.filter((x) => !removed.has(x));
  return newestFirst ? [...added, ...kept] : [...kept, ...added];
}

export function merge3(base: Personal, local: Personal, remote: Personal): Personal {
  // preferences: per field, this device wins only for fields it changed
  const prefs = { ...remote.prefs } as Prefs;
  (Object.keys(prefs) as (keyof Prefs)[]).forEach((k) => {
    if (!same(local.prefs[k], base.prefs[k])) (prefs as Record<string, unknown>)[k] = local.prefs[k];
  });
  const taste = same(local.taste, base.taste) ? remote.taste : local.taste;

  // boards by id
  const bBoards = new Map(base.boards.map((x) => [x.id, x])); const lBoards = new Map(local.boards.map((x) => [x.id, x]));
  const boards: Board[] = [];
  for (const rb of remote.boards) {
    const bb = bBoards.get(rb.id), lb = lBoards.get(rb.id);
    if (bb && !lb) continue;                                 // deleted here
    if (!lb) { boards.push(rb); continue; }                  // only on the server
    boards.push({
      id: rb.id,
      name: bb && lb.name !== bb.name ? lb.name : bb ? rb.name : lb.name,
      productIds: mergeList(bb?.productIds ?? [], lb.productIds, rb.productIds, true),
    });
  }
  for (const lb of local.boards) if (!bBoards.has(lb.id) && !remote.boards.some((x) => x.id === lb.id)) boards.push(lb);  // new here

  // bag by piece + size
  const bBag = new Map(base.bag.map((x) => [lineKey(x), x])); const lBag = new Map(local.bag.map((x) => [lineKey(x), x]));
  const bag: BagLine[] = [];
  for (const rl of remote.bag) {
    const k = lineKey(rl); const bl = bBag.get(k), ll = lBag.get(k);
    if (bl && !ll) continue;                                 // removed here
    if (ll && (!bl || ll.qty !== bl.qty)) bag.push({ ...rl, qty: ll.qty }); else bag.push(rl);
  }
  for (const ll of local.bag) { const k = lineKey(ll); if (!bBag.has(k) && !remote.bag.some((x) => lineKey(x) === k)) bag.push(ll); }

  return {
    taste, prefs,
    follows: mergeList(base.follows, local.follows, remote.follows, false),
    saves: mergeList(base.saves, local.saves, remote.saves, true),
    boards, bag,
  };
}

/** A brand-new account: nothing saved on the server yet. */
export const isBlank = (p: Personal) => same(p, emptyPersonal());

// ---------- what to send to the server to go from `server` to `target` ----------

export type Plan = {
  profile?: { taste: Taste; prefs: Prefs }
  followAdd: string[]; followDel: string[]
  saveAdd: { productId: string; at: string }[]; saveDel: string[]
  boardAdd: { id: string; name: string; at: string }[]; boardRename: { id: string; name: string }[]; boardDel: string[]
  itemAdd: { boardId: string; productId: string; at: string }[]; itemDel: { boardId: string; productId: string }[]
  bagAdd: { productId: string; variant: Record<string, string>; qty: number; at: string }[]
  bagQty: { productId: string; variant: Record<string, string>; qty: number }[]
  bagDel: { productId: string; variant: Record<string, string> }[]
}

/** `now` is injected for tests. Timestamps keep the order: newest-first lists count down, oldest-first lists count up. */
export function plan(server: Personal, target: Personal, now = Date.now()): Plan {
  const at = (ms: number) => new Date(ms).toISOString();
  const has = (xs: string[]) => { const s = new Set(xs); return (x: string) => s.has(x); };
  const inServerFollows = has(server.follows), inTargetFollows = has(target.follows);
  const inServerSaves = has(server.saves), inTargetSaves = has(target.saves);

  const p: Plan = {
    followAdd: target.follows.filter((x) => !inServerFollows(x)), followDel: server.follows.filter((x) => !inTargetFollows(x)),
    saveAdd: target.saves.map((id, i) => ({ productId: id, at: at(now - i) })).filter((x) => !inServerSaves(x.productId)),
    saveDel: server.saves.filter((x) => !inTargetSaves(x)),
    boardAdd: [], boardRename: [], boardDel: [], itemAdd: [], itemDel: [], bagAdd: [], bagQty: [], bagDel: [],
  };
  if (!same(server.taste, target.taste) || !same(server.prefs, target.prefs)) p.profile = { taste: target.taste, prefs: target.prefs };

  const sb = new Map(server.boards.map((b) => [b.id, b])); const tb = new Map(target.boards.map((b) => [b.id, b]));
  target.boards.forEach((b, i) => {
    const old = sb.get(b.id);
    if (!old) p.boardAdd.push({ id: b.id, name: b.name, at: at(now + i) });
    else if (old.name !== b.name) p.boardRename.push({ id: b.id, name: b.name });
    const oldItems = has(old?.productIds ?? []), newItems = has(b.productIds);
    b.productIds.forEach((id, j) => { if (!oldItems(id)) p.itemAdd.push({ boardId: b.id, productId: id, at: at(now - j) }); });
    (old?.productIds ?? []).forEach((id) => { if (!newItems(id)) p.itemDel.push({ boardId: b.id, productId: id }); });
  });
  server.boards.forEach((b) => { if (!tb.has(b.id)) p.boardDel.push(b.id); });   // its items go with it (on delete cascade)

  const sl = new Map(server.bag.map((l) => [lineKey(l), l])); const tl = new Map(target.bag.map((l) => [lineKey(l), l]));
  target.bag.forEach((l, i) => {
    const old = sl.get(lineKey(l)); const variant = normVariant(l.variant) ?? {};
    if (!old) p.bagAdd.push({ productId: l.productId, variant, qty: l.qty, at: at(now + i) });
    else if (old.qty !== l.qty) p.bagQty.push({ productId: l.productId, variant, qty: l.qty });
  });
  server.bag.forEach((l) => { if (!tl.has(lineKey(l))) p.bagDel.push({ productId: l.productId, variant: normVariant(l.variant) ?? {} }); });
  return p;
}

export const planIsEmpty = (p: Plan) => !p.profile && !p.followAdd.length && !p.followDel.length && !p.saveAdd.length && !p.saveDel.length
  && !p.boardAdd.length && !p.boardRename.length && !p.boardDel.length && !p.itemAdd.length && !p.itemDel.length
  && !p.bagAdd.length && !p.bagQty.length && !p.bagDel.length;

/** Saves, boards and bag a visitor made before signing in, added to the account's (site audit 2026-12-23:
    fill a bag without an account). Nothing in the account is removed or reordered; duplicates are skipped. */
export function addAnonCart(account: Personal, anon: Personal): Personal {
  const key = (l: BagLine) => `${l.productId}|${JSON.stringify(normVariant(l.variant) ?? {})}`;
  const inBag = new Set(account.bag.map(key));
  const boards = account.boards.map((b) => ({ ...b, productIds: [...b.productIds] }));
  for (const b of anon.boards) {
    const same = boards.find((x) => x.name.trim().toLowerCase() === b.name.trim().toLowerCase());
    if (same) same.productIds = [...b.productIds.filter((id) => !same.productIds.includes(id)), ...same.productIds];
    else boards.push({ ...b, productIds: [...b.productIds] });
  }
  return {
    ...account,
    saves: [...anon.saves.filter((id) => !account.saves.includes(id)), ...account.saves],   // newest first
    boards,
    bag: [...account.bag, ...anon.bag.filter((l) => !inBag.has(key(l)))],                     // oldest first
  };
}
