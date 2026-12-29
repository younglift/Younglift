// Mock backend for design 07. Same rules the Supabase version will have (docs/design/HANDOFF-07.md):
// real 15-minute holds on every piece with limited stock (HANDOFF-07, FIXES 5.6), stickers computed from data, one order per maker,
// maker applications with approve/reject, reviews only from delivered orders, posts with kinds.
// State lives in memory and, in the browser, in localStorage, so a reload keeps everything.
import type {
  BagLine, Board, BudgetBand, CartHold, Category, ChatMessage, CustomRequest, Delivery, FeedItem, ForYouPiece, Maker,
  MakerApplication, MakerSticker, MakerStats, Order, Post, PostKind, Product, Review, Stickers, Taste, UpliftSticker,
} from '@/lib/types';
import {
  DEMO_ME, ago, ahead, seedApplications, seedMakers, seedMessages, seedOrders, seedPosts, seedProducts,
  seedRequests, seedReviews, seedStats,
} from './mock-data';
import { type Personal, emptyPersonal, emptyPrefs, normPersonal, profileThumbnail } from './personal';
import * as cat from './catalog';
import * as chat from './chat';

export const HOLD_MINUTES = 15;
const MY_CART = 'me';
const DAY = 864e5;
const KEY = 'uplift-demo-v3';
/** Supabase is configured (Vercel). Then a signed-out visitor keeps saves, boards and bag in this browser only (site audit
    2026-12-23: fill a bag before signing up; they move into the account on sign-in), follows need an account,
    and a signed-in buyer's own data comes from Supabase through ./sync. Without it (local dev, QA) this is the full demo. */
const LIVE = !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

type State = ReturnType<typeof fresh>;
function fresh() {
  const products = seedProducts();
  const byId = new Map(products.map((p) => [p.id, p]));
  return {
    me: { ...DEMO_ME, profilePhoto: '', ...(LIVE ? { address: emptyPrefs().address } : {}), taste: { categories: [] as Category[], styles: [] as string[], materials: [] as string[] } as Taste, onboarded: false, hintsSeen: false },
    makers: seedMakers(),
    products,
    follows: (LIVE ? [] : ['inez', 'mara', 'ula']) as string[],
    saves: (LIVE ? [] : ['bracelet', 'plates', 'bag', 'candle', 'lake']) as string[],
    boards: (LIVE ? [] : [
      { id: 'b1', name: 'For my sister', productIds: ['bag', 'plates'] },
      { id: 'b2', name: 'Rings I like', productIds: ['bracelet'] },
    ]) as Board[],
    bag: [] as BagLine[],
    // Browser-only demo: another shopper holds Inez's Soft loop, so "In someone's bag" can be seen; seeded orders,
    // chats and requests show the screens. On the live site a new visitor starts with none of them (site audit 2026-12-23).
    holds: (LIVE ? [] : [{ pieceId: 'soft', cartId: 'someone-else', qty: 1, expiresAt: new Date(Date.now() + 11 * 60e3).toISOString() }]) as CartHold[],
    orders: (LIVE ? [] : seedOrders().map((o) => ({ ...o, lines: o.lines.map((l) => ({ ...l, product: { ...byId.get(l.productId)! } })) }))) as Order[],
    reviews: seedReviews(),
    posts: seedPosts(),
    messages: LIVE ? [] : seedMessages(),
    requests: LIVE ? [] : seedRequests(),
    applications: LIVE ? [] : seedApplications(),
    stats: seedStats() as Record<string, MakerStats>,
    hiddenMakers: [] as string[],
    myMakerId: (LIVE ? null : 'mara') as string | null,
    payouts: (LIVE ? {} : { mara: 'connected' }) as Record<string, 'connected' | 'not_connected'>,
    readThreads: [] as string[],
    anonCart: true,   // this browser's saves/boards/bag are its visitor's own (see load)
    watchedStories: [] as string[],   // makers whose story video this buyer opened full screen (FIXES 13.7)
  };
}

let state: State = fresh();
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      state = { ...fresh(), ...JSON.parse(raw) };
      // FIXES P11: demo data saved before the Discover heroes existed gets them from the seed (same piece id).
      const seed = new Map(seedProducts().map((p) => [p.id, p.hero]));
      state.products = state.products.map((p) => (p.hero || !seed.get(p.id) ? p : { ...p, hero: seed.get(p.id) }));
      // Live site: a signed-out browser holds no one's follows/saves/boards/bag (older versions stored demo ones here).
      // Saves, boards and bag stored by versions before 2026-12-28 were demo data: cleared once (anonCart marks it).
      if (LIVE) { const f = fresh(); const stored = JSON.parse(raw) as { anonCart?: boolean }; state.follows = f.follows; if (!stored.anonCart) { state.saves = f.saves; state.boards = f.boards; state.bag = []; state.holds = state.holds.filter((h) => h.cartId !== MY_CART); } state.me = { ...f.me, taste: state.me.taste, onboarded: state.me.onboarded, hintsSeen: state.me.hintsSeen };
        // ...and no demo hold, orders, chats or requests saved by older versions (site audit 2026-12-23).
        const ids = (xs: { id: string }[]) => new Set(xs.map((x) => x.id));
        const sm = ids(seedMessages()), so = ids(seedOrders()), sr = ids(seedRequests());
        state.holds = state.holds.filter((h) => h.cartId !== 'someone-else');
        state.messages = (state.messages ?? []).filter((x) => !sm.has(x.id));
        state.orders = (state.orders ?? []).filter((x) => !so.has(x.id));
        state.requests = (state.requests ?? []).filter((x) => !sr.has(x.id)); }
    }
  } catch { /* storage blocked or corrupt: start fresh */ }
}

// ---------- signed-in account (phase 1: the buyer's own data lives in Supabase, see ./sync) ----------

export type Account = { id: string; email: string; name: string; since?: string };
let account: Account | null = null;
/** The signed-out browser's own data, kept aside while an account is active (it is what gets stored under KEY). */
let anon: { personal: Personal; me: State['me'] } | null = null;
let changeHook: (() => void) | null = null;
let gate: Promise<void> | null = null;

/** Every data function waits here, so nothing reads or writes before a signed-in buyer's data has arrived. */
async function ready() { load(); if (gate) await gate; }

function readPersonal(): Personal {
  return normPersonal({
    taste: state.me.taste,
    prefs: { profilePhoto: state.me.profilePhoto, onboarded: state.me.onboarded, hintsSeen: state.me.hintsSeen, address: state.me.address, notify: state.me.notify, watchedStories: state.watchedStories ?? [], hiddenMakers: state.hiddenMakers },
    follows: state.follows, saves: state.saves, boards: state.boards, bag: state.bag,
  });
}
function writePersonal(p: Personal) {
  state.me = { ...state.me, profilePhoto: p.prefs.profilePhoto, taste: clone(p.taste), onboarded: p.prefs.onboarded, hintsSeen: p.prefs.hintsSeen, address: clone(p.prefs.address), notify: clone(p.prefs.notify) };
  state.watchedStories = [...p.prefs.watchedStories]; state.hiddenMakers = [...p.prefs.hiddenMakers];
  state.follows = [...p.follows]; state.saves = [...p.saves]; state.boards = clone(p.boards); state.bag = clone(p.bag);
  // holds follow the bag: drop holds for pieces no longer in it, hold pieces that arrived from another device
  state.holds = state.holds.filter((h) => h.cartId !== MY_CART || state.bag.some((l) => l.productId === h.pieceId));
  Array.from(new Set(state.bag.map((l) => l.productId))).forEach((id) => { if (!myHold(id)) holdMine(id); });
}
// Chats are still browser-only. Keep new signed-in history out of the shared
// catalogue. Old unowned demo messages cannot be attributed to an account.
type History = Pick<State, 'messages' | 'readThreads'>;
let sharedHistory: History | undefined;
let chatOwner: string | null = null;
const chatKey = (id: string) => 'uplift-chat-v1-' + id;
let savedChatSize = '';
const chatSize = () => state.messages.length + ':' + state.readThreads.length;

export const getChatOwner = () => chatOwner;
export function _setChatOwner(id: string | null) {
  if (id === chatOwner) return;
  load();
  if (!chatOwner) sharedHistory = { messages: state.messages, readThreads: state.readThreads };
  chatOwner = id;
  if (LIVE) { liveChatsFor(id); if (!id) sharedHistory = undefined; listeners.forEach(fn => fn()); return; }
  let history = id ? undefined : sharedHistory;
  if (id) {
    try {
      const raw = window.localStorage.getItem(chatKey(id));
      const data = raw && JSON.parse(raw);
      if (Array.isArray(data?.messages) && Array.isArray(data?.readThreads)) history = data;
    } catch { /* unreadable history, show seed messages only */ }
  }
  // Live site: an account's chats hold only real messages (no seeded demo chats, site audit 2026-12-23).
  const seeded = LIVE ? new Set(seedMessages().map((m) => m.id)) : null;
  state.messages = seeded ? (history?.messages ?? []).filter((m: ChatMessage) => !seeded.has(m.id)) : history?.messages ?? seedMessages();
  state.readThreads = history?.readThreads ?? [];
  savedChatSize = chatSize();
  if (!id) sharedHistory = undefined;
  listeners.forEach(fn => fn());
}

// ---------- live chats (phase 3, 2026-12-29): Supabase is the only copy; ./chat talks to it ----------
let chatRows: chat.ChatRow[] = [];
let chatLinks = new Map<string, string>();
let chatNames = new Map<string, string>();
let chatReads = new Map<string, string>();
let chatGate: Promise<void> | null = null;
let chatOpen: (() => void) | null = null;
let chatStop: (() => void) | null = null;
let chatGen = 0;
let chatLoaded = 0;
const CHAT_GATE_MS = 6000;
/** Chat functions wait here until the signed-in account's threads have arrived (or the wait timed out). */
async function chatsReady() { await ready(); if (chatGate) await chatGate; }

function liveChatsFor(id: string | null) {
  chatGen += 1;
  chatStop?.(); chatStop = null;
  chatRows = []; chatLinks = new Map(); chatNames = new Map(); chatReads = new Map(); chatLoaded = 0;
  state.messages = []; state.readThreads = [];
  chatOpen?.(); chatOpen = null; chatGate = null;
  if (!id) return;
  // chats written by the browser-only versions stay on no device
  try { window.localStorage.removeItem(chatKey(id)); } catch { /* blocked */ }
  chatGate = new Promise<void>((r) => { chatOpen = r; });
  const my = chatGen;
  setTimeout(() => { if (my === chatGen) { chatOpen?.(); chatOpen = null; } }, CHAT_GATE_MS);
}

function rebuildChats() {
  if (!account) return;
  const me = account.id;
  state.messages = chatRows.map((r) => chat.toMessage(r, me, chatLinks, chatNames));
  const last = new Map<string, chat.ChatRow>();
  for (const r of chatRows) if (r.buyerId === me) last.set(r.makerId, r);
  state.readThreads = Array.from(last.values()).filter((r) => {
    const read = chatReads.get(chat.threadKey(r.makerId, r.buyerId));
    return !!read && read >= r.at;
  }).map((r) => `${r.makerId}:${r.id}`);
  listeners.forEach((fn) => fn());
}

/** Add rows that arrived (sent here, live update or reload), keeping time order and no duplicates. */
async function addChatRows(rows: chat.ChatRow[]) {
  const my = chatGen;
  const known = new Set(chatRows.map((r) => r.id));
  const fresh = rows.filter((r) => !known.has(r.id));
  if (!fresh.length) return;
  const needLinks = fresh.filter((r) => r.path && !chatLinks.has(r.path));
  const needNames = !!account && fresh.some((r) => r.buyerId !== account!.id && !chatNames.has(r.buyerId));
  const [links, names] = await Promise.all([
    needLinks.length ? chat.signLinks(needLinks).catch(() => new Map<string, string>()) : Promise.resolve(new Map<string, string>()),
    needNames && state.myMakerId ? chat.buyerNames(state.myMakerId).catch(() => new Map<string, string>()) : Promise.resolve(new Map<string, string>()),
  ]);
  if (my !== chatGen) return;
  links.forEach((v, k) => chatLinks.set(k, v)); names.forEach((v, k) => chatNames.set(k, v));
  const ids = new Set(chatRows.map((r) => r.id));
  chatRows = chatRows.concat(fresh.filter((r) => !ids.has(r.id))).sort((a, b) => a.at.localeCompare(b.at));
  rebuildChats();
}

/** ./sync only: load (or reload) every thread of the signed-in account, then listen for new messages. */
export async function _loadChats() {
  if (!LIVE || !account) return;
  const my = chatGen; const me = account.id;
  try {
    const c = await chat.fetchChats(state.myMakerId);
    if (my !== chatGen) return;
    // keep rows that arrived live while this load was on its way
    const ids = new Set(c.rows.map((r) => r.id));
    chatRows = c.rows.concat(chatRows.filter((r) => !ids.has(r.id))).sort((a, b) => a.at.localeCompare(b.at));
    chatLinks = c.links; chatNames = c.names; chatReads = c.reads; chatLoaded = Date.now();
    rebuildChats();
    if (!chatStop) {
      const stop = await chat.subscribeChats(me, (r) => { void addChatRows([r]); }, () => { void _loadChats(); });
      if (my !== chatGen) stop(); else chatStop = stop;
    }
  } catch (e) {
    console.warn('[uplift] could not load messages', e);
  } finally {
    if (my === chatGen) { chatOpen?.(); chatOpen = null; }
  }
}
/** Signed links last 6 hours: reload threads well before they run out. */
export const _chatsStale = () => LIVE && !!account && Date.now() - chatLoaded > 60 * 60 * 1000;

function persist(required = false) {
  if (typeof window === 'undefined') return;
  try {
    let out: State = state;
    if (account && anon) {   // never store a signed-in buyer's data under the shared demo key
      const keep = { ...state, me: anon.me };
      const p = anon.personal;
      out = { ...keep, follows: p.follows, saves: p.saves, boards: p.boards, bag: p.bag, watchedStories: p.prefs.watchedStories, hiddenMakers: p.prefs.hiddenMakers, holds: state.holds.filter((h) => h.cartId !== MY_CART) };
    }
    if (chatOwner && sharedHistory) {
      out = { ...out, ...sharedHistory };
      // The mock only appends messages and read markers. Avoid rewriting large
      // attachments on unrelated saves (and overwriting another tab's changes).
      if (!LIVE && savedChatSize !== chatSize()) {
        const { messages, readThreads } = state;
        window.localStorage.setItem(chatKey(chatOwner), JSON.stringify({ messages, readThreads }));
        savedChatSize = chatSize();
      }
      required = false; // The attachment is already safely stored in this account.
    }
    window.localStorage.setItem(KEY, JSON.stringify(out));
  } catch (error) { if (required) throw error; }
}
function save(required = false) {
  persist(required);
  listeners.forEach((fn) => fn());
  changeHook?.();
}

/** ./sync only. Switch between the signed-out browser and a signed-in account. */
export function _setAccount(a: Account | null, personal?: Personal) {
  load();
  _setChatOwner(a?.id ?? null);
  if (a && !account) anon = { personal: readPersonal(), me: clone(state.me) };
  if (!a) {
    if (account && anon) { writePersonal(anon.personal); state.me = anon.me; }
    else if (account) { writePersonal(emptyPersonal()); state.me = fresh().me; }
    account = null; anon = null;
  } else {
    account = a;
    state.me = { ...state.me, name: a.name, email: a.email, city: '', since: a.since ?? state.me.since };
    if (personal) writePersonal(personal);
  }
  persist(); listeners.forEach((fn) => fn());
}
/** ./sync only. After the signed-out saves, boards and bag moved into the account, the browser's copy is emptied
    (so signing out doesn't show them twice, and they don't move again). */
export function _clearAnonCart() {
  if (!anon) return;
  anon = { ...anon, personal: { ...anon.personal, saves: [], boards: [], bag: [] } };
  persist();
}
/** ./sync only. The anonymous browser's data (taste picked before signing up is carried into a new account). */
export function _anonPersonal(): Personal { load(); return anon ? clone(anon.personal) : readPersonal(); }
export function _personal(): Personal { load(); return readPersonal(); }
/** ./sync only. Data from the server: replace, re-render, no change hook (it is not a local edit). */
export function _applyPersonal(p: Personal) { load(); writePersonal(p); persist(); listeners.forEach((fn) => fn()); }
export function _onChange(fn: (() => void) | null) { changeHook = fn; }
export function _setGate(p: Promise<void> | null) { gate = p; }
export const _live = LIVE;
/** Live site: chats go through Supabase (attachments as File, private bucket). */
export const liveChat = LIVE;

// ---------- phase 2: catalog from Supabase ----------

const errorListeners = new Set<(message: string) => void>();
/** UI: told when a change could not be saved (the change was not applied). */
export function onDataError(fn: (message: string) => void) { errorListeners.add(fn); return () => { errorListeners.delete(fn); }; }
/** Report and stop: the caller's next steps (a "Saved" toast, a redirect) don't run. */
function fail(e: unknown, message = 'Couldn’t save. Check your connection and try again.'): never {
  console.warn('[uplift]', e);
  // a database limit (text too long, number out of range) is not a connection problem
  if ((e as { code?: string })?.code === '23514') message = 'Something is too long or out of range. Shorten it and try again.';
  errorListeners.forEach((f) => f(message));
  throw e instanceof Error ? e : new Error(String(e));
}
/** Signed-in on the live site: changes go to Supabase first. */
const remote = () => LIVE && !!account;

/** ./sync only. The catalog this visitor may see; a signed-in maker's own studio comes with it. */
export function _setCatalog(c: cat.Catalog) {
  load();
  state.makers = c.makers.map(({ ownerId: _o, payoutsConnected: _p, ...m }) => m);
  state.products = c.products; state.posts = c.posts; state.reviews = c.reviews;
  const mine = account ? c.makers.find((m) => m.ownerId === account!.id) : undefined;
  state.myMakerId = mine?.id ?? null;
  state.payouts = mine ? { [mine.id]: mine.payoutsConnected ? 'connected' : 'not_connected' } : {};
  // bag lines for pieces that are gone stay in the account (getBag skips them), so this device and the server never disagree
  persist(); listeners.forEach((fn) => fn());
}
/** Re-render hooks when data changes (lib/useData.ts). */
export function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
/** Resets the demo catalog. A signed-in buyer keeps their own data. */
export async function resetDemo() {
  await ready();
  const keep = account ? { personal: readPersonal(), me: clone(state.me) } : null;
  state = fresh();
  savedChatSize = '';
  if (keep) { writePersonal(keep.personal); state.me = keep.me; }
  save();
}

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const now = () => Date.now();
const within = (iso: string | undefined, days: number) => !!iso && now() - new Date(iso).getTime() < days * DAY;
const uid = (p: string) => `${p}${now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/** UUID (boards are stored in Supabase with uuid ids). */
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID()
  : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); }));
const makerOf = (id: string) => state.makers.find((m) => m.id === id);
const productOf = (id: string) => state.products.find((p) => p.id === id);

// ---------- stickers (computed, never stored) ----------

function validMakerSticker(p: Product): MakerSticker | undefined {
  const s = p.makerSticker;
  if (!s) return undefined;
  if (s === 'one_of_one' && !p.oneOfAKind) return undefined;
  if (s === 'made_to_order' && !p.madeToOrder) return undefined;
  if (s === 'small_batch' && !p.batchSize) return undefined;
  if (s === 'made_in_collab' && !p.collabMakerId) return undefined;
  return s;
}
function upliftSticker(p: Product, m: Maker | undefined): UpliftSticker | undefined {
  if (state.posts.some((x) => x.kind === 'in_progress' && x.productIds.includes(p.id) && within(x.createdAt, 30))) return 'in_progress';
  if (!p.madeToOrder && p.madeCount > 1 && freeFor(p) === 1) return 'last_one_left';
  if (within(p.restockedAt, 7) && p.stock > 0) return 'back_in_stock';
  if (within(p.createdAt, 7)) return 'just_dropped';
  if (m && within(m.liveAt, 30)) return 'new_maker';
  return undefined;
}
export function stickersFor(p: Product, m?: Maker): Stickers {
  return { maker: validMakerSticker(p), uplift: upliftSticker(p, m ?? makerOf(p.makerId)) };
}

// ---------- holds (cart_holds) ----------

function activeHolds() {
  state.holds = state.holds.filter((h) => new Date(h.expiresAt).getTime() > now() || h.cartId === MY_CART);
  return state.holds.filter((h) => new Date(h.expiresAt).getTime() > now());
}
/** Pieces others hold right now. Free stock for me = stock − that. */
const othersHold = (id: string) => activeHolds().filter((h) => h.pieceId === id && h.cartId !== MY_CART).reduce((a, h) => a + h.qty, 0);
const limited = (p: Product) => !p.madeToOrder;
const freeFor = (p: Product) => (p.madeToOrder ? Infinity : Math.max(0, p.stock - othersHold(p.id)));
const heldByOther = (id: string) => { const p = productOf(id); return !!p && limited(p) && !p.sold && freeFor(p) <= 0; };
const myHold = (id: string) => state.holds.find((h) => h.pieceId === id && h.cartId === MY_CART);
const bagQty = (id: string) => state.bag.filter((l) => l.productId === id).reduce((a, l) => a + l.qty, 0);
/** (Re)hold everything of this piece in my bag for 15 minutes. */
function holdMine(id: string) {
  const p = productOf(id); state.holds = state.holds.filter((h) => !(h.pieceId === id && h.cartId === MY_CART));
  const q = bagQty(id); if (p && limited(p) && q > 0) state.holds.push({ pieceId: id, cartId: MY_CART, qty: q, expiresAt: new Date(now() + HOLD_MINUTES * 60e3).toISOString() });
}

function view(p: Product): Product {
  const m = makerOf(p.makerId);
  return { ...p, isSaved: state.saves.includes(p.id), stickers: stickersFor(p, m), heldByOther: heldByOther(p.id), freeStock: p.madeToOrder ? undefined : freeFor(p) };
}
/** Reviews a buyer may see: none for example shops (site audit 2026-12-23, EU rules on fake reviews). */
const visibleReviews = () => state.reviews.filter((x) => !makerOf(x.makerId)?.isDemo);
function rating(makerId: string) {
  const r = visibleReviews().filter((x) => x.makerId === makerId);
  return r.length ? { avg: Math.round((r.reduce((a, x) => a + x.rating, 0) / r.length) * 10) / 10, count: r.length } : undefined;
}
function viewMaker(m: Maker): Maker {
  return { ...m, isFollowing: state.follows.includes(m.id), rating: rating(m.id), storyWatched: (state.watchedStories ?? []).includes(m.id) };
}
const visible = (p: Product) => p.status === 'live' && makerOf(p.makerId)?.status === 'live' && !p.privateFor;
/** Private listings are visible (and buyable) only for the buyer they were made for. */
const buyable = (p: Product) => p.status === 'live' && makerOf(p.makerId)?.status === 'live' && (!p.privateFor || p.privateFor === MY_CART);

// ---------- buyer: browse ----------

export async function getMe() { await ready(); return clone(state.me); }
export async function getProfilePhoto(id: string) {
  await ready();
  if (LIVE) return account?.id === id ? state.me.profilePhoto : '';
  try { return profileThumbnail(localStorage.getItem('uplift-avatar-' + id)); } catch { return ''; }
}
export async function saveProfilePhoto(id: string, photo: string) {
  await ready();
  if (!id || (photo && !profileThumbnail(photo))) throw new Error('Invalid profile photo');
  if (!LIVE) {
    if (photo) localStorage.setItem('uplift-avatar-' + id, photo);
    else localStorage.removeItem('uplift-avatar-' + id);
    listeners.forEach(fn => fn());
    return;
  }
  if (account?.id !== id) throw new Error('Account changed');
  const prefs = { ...readPersonal().prefs, profilePhoto: photo };
  if (photo && new Blob([JSON.stringify(prefs)]).size > 18000) throw new Error('Profile size limit');
  state.me.profilePhoto = photo;
  save();
}
export async function saveTaste(t: Taste) { await ready(); state.me.taste = clone(t); state.me.onboarded = true; save(); }
export async function saveAddress(a: typeof DEMO_ME.address) { await ready(); state.me.address = clone(a); save(); }
export async function saveNotify(n: typeof DEMO_ME.notify) { await ready(); state.me.notify = clone(n); save(); }
export async function markOnboarded() { await ready(); state.me.onboarded = true; save(); }
export async function markHintsSeen() { await ready(); if (!state.me.hintsSeen) { state.me.hintsSeen = true; save(); } }

/** One maker per screen: taste first, followed boosted, and every 5th a maker outside the taste ("Picked for you"). */
export async function getFeed(): Promise<FeedItem[]> {
  await ready();
  const taste = state.me.taste.categories;
  const live = state.makers.filter((m) => m.status === 'live' && !state.hiddenMakers.includes(m.id));
  const fits = (m: Maker) => !taste.length || m.categories.some((c) => taste.includes(c));
  const score = (m: Maker) => (state.follows.includes(m.id) ? 1 : 0);
  const inTaste = live.filter(fits).sort((a, b) => score(b) - score(a));
  const outside = live.filter((m) => !fits(m));
  const items: FeedItem[] = [];
  inTaste.forEach((m, i) => {
    items.push({ maker: viewMaker(m), products: productsFor(m.id), reason: 'taste' });
    if ((i + 1) % 2 === 0 && outside.length) {
      const s = outside.shift()!;
      items.push({ maker: viewMaker(s), products: productsFor(s.id), reason: 'surprise' });
    }
  });
  outside.forEach((s) => items.push({ maker: viewMaker(s), products: productsFor(s.id), reason: 'surprise' }));
  return clone(items.filter((x) => x.products.length));
}
/** For you (FIXES 13.2): one piece per screen. Makers in getFeed's order (taste first, followed boosted); round by
    round, the next piece comes from the maker with the fewest pieces shown so far (ties: feed order), with two rules:
    never the same maker twice in a row, and at most 2 pieces of one maker in any 8. When nothing fits both (few makers
    left, as in the demo), only "never twice in a row" is kept (Justinas 2026-11-30): then the maker with the fewest
    pieces in the last 7 goes next, and no pick may leave one maker with more pieces than the others can split up,
    so every piece still shows. */
export async function getForYou(): Promise<ForYouPiece[]> {
  const makers = await getFeed();
  const left = makers.map((it) => it.products.map((p) => p.id));
  const shown = makers.map(() => 0);
  const out: ForYouPiece[] = [];
  const last = () => out.length ? out[out.length - 1].maker.id : '';
  const inWindow = (id: string) => out.slice(-7).filter((x) => x.maker.id === id).length;
  for (;;) {
    const total = left.reduce((a, l) => a + l.length, 0);
    // a pick may never leave one maker with more pieces than can still be split up by the others
    const canFinish = (i: number) => left.every((l, j) => (j === i ? l.length - 1 : l.length) <= total - l.length);
    const all = makers.map((_, i) => i).filter((i) => left[i].length && makers[i].maker.id !== last());
    if (!all.length) break;
    const open = all.filter(canFinish).length ? all.filter(canFinish) : all;
    const strict = open.filter((i) => inWindow(makers[i].maker.id) < 2);
    const i = strict.length
      ? strict.reduce((a, b) => (shown[b] < shown[a] ? b : a))
      // relaxed: the fewest pieces in the last 7, then the maker with the most pieces left
      : open.reduce((a, b) => {
        const wa = inWindow(makers[a].maker.id), wb = inWindow(makers[b].maker.id);
        return wb < wa || (wb === wa && left[b].length > left[a].length) ? b : a;
      });
    shown[i]++;
    out.push({ ...makers[i], pieceId: left[i].shift()! });
  }
  return out;
}
function productsFor(makerId: string) {
  const m = makerOf(makerId);
  const list = state.products.filter((p) => p.makerId === makerId && visible(p)).map(view);
  // collage pieces first, available before sold
  const order = (p: Product) => (m?.collage.indexOf(p.id) ?? -1) >= 0 ? m!.collage.indexOf(p.id) : 9;
  return list.sort((a, b) => Number(a.sold) - Number(b.sold) || order(a) - order(b));
}
/** FIXES 13.7: her story was watched full screen once, so the ring around her avatar turns grey. */
export async function markStoryWatched(makerId: string) {
  await ready(); state.watchedStories = state.watchedStories ?? [];
  if (!state.watchedStories.includes(makerId)) { state.watchedStories.push(makerId); save(); }
}
/** "Not for me" on a surprise maker: don't show her in Discover again. */
export async function hideMaker(makerId: string) { await ready(); state.hiddenMakers.push(makerId); save(); }

export async function getMakers(): Promise<Maker[]> { await ready(); return clone(state.makers.filter((m) => m.status === 'live').map(viewMaker)); }
export async function getMaker(slug: string): Promise<Maker | null> {
  await ready(); const m = state.makers.find((x) => x.slug === slug); return m ? clone(viewMaker(m)) : null;
}
export async function getMakerProducts(makerId: string): Promise<Product[]> { await ready(); return clone(productsFor(makerId)); }
export async function getProduct(id: string): Promise<{ product: Product; maker: Maker } | null> {
  await ready(); const p = productOf(id); const m = p && makerOf(p.makerId);
  if (p?.privateFor && p.privateFor !== MY_CART) return null;
  return p && m ? clone({ product: view(p), maker: viewMaker(m) }) : null;
}
export async function getPosts(makerId: string): Promise<Post[]> {
  await ready(); return clone(state.posts.filter((p) => p.makerId === makerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}
export async function getReviews(makerId: string): Promise<(Review & { productTitle: string })[]> {
  await ready();
  return clone(visibleReviews().filter((r) => r.makerId === makerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => ({ ...r, productTitle: productOf(r.productId)?.title ?? '' })));
}

export const CATEGORY_LABEL: Record<Category, string> = {
  jewelry: 'Jewellery', ceramics: 'Ceramics', crochet: 'Crochet & knit', clothing: 'Clothing',
  accessories: 'Bags & accessories', home: 'Home', prints: 'Art & prints', leather: 'Leather', wood: 'Wood', other: 'Other',
};
export async function getCategories() {
  await ready();
  // Same pieces the category page lists (sold ones included), so the tile count matches the results (QUALITY 2.9).
  const live = state.products.filter((p) => visible(p));
  const cats: Category[] = ['jewelry', 'ceramics', 'clothing', 'accessories', 'home', 'prints', 'crochet'];
  return cats.map((c) => {
    const list = live.filter((p) => p.category === c);
    return { id: c, label: CATEGORY_LABEL[c], count: list.length, image: (list.find((p) => !p.sold) ?? list[0])?.images[0] };
  });
}

export async function search(q: string, filters: { category?: Category } = {}): Promise<{ makers: Maker[]; products: Product[] }> {
  await ready();
  const t = q.trim().toLowerCase();
  const words = t.split(/\s+/).filter(Boolean);
  const hit = (s: string) => words.every((w) => s.toLowerCase().includes(w));
  const products = state.products.filter((p) => {
    if (!visible(p)) return false;
    const m = makerOf(p.makerId);
    if (filters.category && p.category !== filters.category) return false;
    return !words.length || hit(`${p.title} ${p.kind ?? ''} ${p.materials.join(' ')} ${p.description} ${m?.name} ${m?.city} ${CATEGORY_LABEL[p.category]}`);
  }).map(view);
  const makers = state.makers.filter((m) => m.status === 'live' && words.length && hit(`${m.name} ${m.studio} ${m.city} ${m.categories.map((c) => CATEGORY_LABEL[c]).join(' ')}`)).map(viewMaker);
  return clone({ makers, products });
}
export async function getSimilar(productId: string): Promise<Product[]> {
  await ready(); const p = productOf(productId); if (!p) return [];
  return clone(state.products.filter((x) => x.id !== p.id && visible(x) && !x.sold && x.makerId === p.makerId).slice(0, 3).map(view));
}

// ---------- follow, save, boards ----------

export async function toggleFollow(makerId: string): Promise<boolean> {
  await ready(); const m = makerOf(makerId); const on = !state.follows.includes(makerId);
  state.follows = on ? [...state.follows, makerId] : state.follows.filter((x) => x !== makerId);
  if (m) m.followers += on ? 1 : -1;
  save(); return on;
}
export async function getFollowing(): Promise<Maker[]> { await ready(); return clone(state.makers.filter((m) => state.follows.includes(m.id)).map(viewMaker)); }
/** New pieces and posts from followed makers, newest first. */
export async function getFollowingFeed() {
  await ready();
  type Upd = { makerId: string; at: string; kind: 'pieces'; products: Product[] } | { makerId: string; at: string; kind: 'post'; post: Post };
  const out: Upd[] = [];
  for (const id of state.follows) {
    const fresh14 = state.products.filter((p) => p.makerId === id && visible(p) && within(p.createdAt, 21)).map(view);
    if (fresh14.length) out.push({ makerId: id, kind: 'pieces', products: fresh14, at: fresh14.map((p) => p.createdAt).sort().reverse()[0] });
    state.posts.filter((p) => p.makerId === id && within(p.createdAt, 21)).forEach((post) => out.push({ makerId: id, kind: 'post', post, at: post.createdAt }));
  }
  return clone(out.sort((a, b) => b.at.localeCompare(a.at)));
}
export async function toggleSave(productId: string): Promise<boolean> {
  await ready();
  if (state.saves.includes(productId)) {
    state.saves = state.saves.filter((x) => x !== productId);
    state.boards.forEach((b) => { b.productIds = b.productIds.filter((x) => x !== productId); });
    save(); return false;
  }
  state.saves = [productId, ...state.saves]; save(); return true;
}
export async function getSaved(): Promise<Product[]> {
  await ready(); return clone(state.saves.map(productOf).filter((p): p is Product => !!p).map(view));
}
export async function getBoards(): Promise<Board[]> { await ready(); return clone(state.boards); }
export async function createBoard(name: string): Promise<Board> {
  await ready(); const b: Board = { id: newId(), name: name.trim().slice(0, 60) || 'New board', productIds: [] }; state.boards.push(b); save(); return clone(b);
}
export async function addToBoard(boardId: string, productId: string) {
  await ready(); const b = state.boards.find((x) => x.id === boardId); if (!b) return;
  if (!state.saves.includes(productId)) state.saves.unshift(productId);
  if (!b.productIds.includes(productId)) b.productIds.unshift(productId);
  save();
}
export async function removeFromBoard(boardId: string, productId: string) {
  await ready(); const b = state.boards.find((x) => x.id === boardId); if (!b) return;
  b.productIds = b.productIds.filter((x) => x !== productId); save();
}
export async function deleteBoard(boardId: string) { await ready(); state.boards = state.boards.filter((b) => b.id !== boardId); save(); }

// ---------- bag + 15-minute holds ----------

export type BagView = {
  groups: {
    maker: Maker
    lines: (BagLine & { product: Product; hold?: { expiresAt: string; expired: boolean } })[]
    itemsCents: number; shippingCents: number; freeShippingLeftCents?: number; upsell: Product[]
  }[]
  holdEndsAt?: string   // earliest active hold in my bag
  heldCount: number     // pieces held for me right now
  count: number
}
function shippingFor(m: Maker, itemsCents: number, delivery: Delivery = 'locker') {
  if (m.freeShippingFromCents != null && itemsCents >= m.freeShippingFromCents) return 0;
  return delivery === 'door' ? 690 : 490;
}
export async function getBag(): Promise<BagView> {
  await ready(); activeHolds();
  const lines = state.bag.map((l) => ({ ...l, product: productOf(l.productId) })).filter((l) => l.product) as (BagLine & { product: Product })[];
  const makerIds = Array.from(new Set(lines.map((l) => l.product.makerId)));
  const groups = makerIds.map((id) => {
    const m = makerOf(id)!;
    const mine = lines.filter((l) => l.product.makerId === id).map((l) => {
      const h = myHold(l.productId);
      return { ...l, product: view(l.product), hold: h ? { expiresAt: h.expiresAt, expired: new Date(h.expiresAt).getTime() <= now() } : undefined };
    });
    const itemsCents = mine.reduce((a, l) => a + l.product.priceCents * l.qty, 0);
    const left = m.freeShippingFromCents != null ? Math.max(0, m.freeShippingFromCents - itemsCents) : undefined;
    const upsell = left ? state.products.filter((p) => p.makerId === id && visible(p) && !p.sold && !heldByOther(p.id) && !state.bag.some((b) => b.productId === p.id) && !p.sizes).slice(0, 3).map(view) : [];
    return { maker: viewMaker(m), lines: mine, itemsCents, shippingCents: shippingFor(m, itemsCents), freeShippingLeftCents: left, upsell };
  });
  const active = state.holds.filter((h) => h.cartId === MY_CART && new Date(h.expiresAt).getTime() > now()).map((h) => h.expiresAt).sort();
  const heldCount = state.holds.filter((h) => h.cartId === MY_CART && new Date(h.expiresAt).getTime() > now()).reduce((a, h) => a + h.qty, 0);
  return clone({ groups, holdEndsAt: active[0], heldCount, count: lines.reduce((a, l) => a + l.qty, 0) });
}
/** For checkout: the hold timer and how many pieces it covers. */
export async function getHoldInfo() { const b = await getBag(); return { endsAt: b.holdEndsAt, count: b.heldCount }; }
export async function getBagCount() { await ready(); return state.bag.reduce((a, l) => a + l.qty, 0); }

export type AddResult = { ok: true } | { ok: false; reason: 'sold' | 'held' | 'size' | 'missing' };
export async function addToBag(line: BagLine): Promise<AddResult> {
  await ready();
  const p = productOf(line.productId);
  if (!p || !buyable(p)) return { ok: false, reason: 'missing' };
  if (p.sold) return { ok: false, reason: 'sold' };
  if (p.sizes && !line.variant?.[p.sizes.label]) return { ok: false, reason: 'size' };
  const free = freeFor(p) - bagQty(p.id);
  if (limited(p) && free <= 0) return bagQty(p.id) ? { ok: true } : { ok: false, reason: 'held' };
  const same = state.bag.find((l) => l.productId === p.id && JSON.stringify(l.variant ?? {}) === JSON.stringify(line.variant ?? {}));
  const add = Math.min(line.qty, p.madeToOrder ? 10 : free);
  if (same) same.qty += add; else state.bag.push({ productId: p.id, qty: add, variant: line.variant });
  holdMine(p.id);
  save(); return { ok: true };
}
export async function isInBag(productId: string) { await ready(); return state.bag.some((l) => l.productId === productId); }
export async function setBagQty(productId: string, variant: Record<string, string> | undefined, qty: number) {
  await ready(); const p = productOf(productId);
  const l = state.bag.find((x) => x.productId === productId && JSON.stringify(x.variant ?? {}) === JSON.stringify(variant ?? {}));
  if (!l || !p) return;
  const others = bagQty(productId) - l.qty;
  l.qty = Math.max(1, Math.min(p.madeToOrder ? 10 : freeFor(p) - others, qty)); holdMine(productId); save();
}
export async function removeFromBag(productId: string, variant?: Record<string, string>) {
  await ready();
  state.bag = state.bag.filter((x) => !(x.productId === productId && JSON.stringify(x.variant ?? {}) === JSON.stringify(variant ?? {})));
  holdMine(productId);
  save();
}
/** Hold ended: hold it again if enough is still free. */
export async function holdAgain(productId: string): Promise<AddResult> {
  await ready(); const p = productOf(productId); if (!p) return { ok: false, reason: 'missing' };
  if (freeFor(p) < bagQty(productId)) return { ok: false, reason: 'held' };
  holdMine(productId); save(); return { ok: true };
}

// ---------- checkout (one order + PaymentIntent per maker; "Pay for all" = one group) ----------

export type CheckoutInput = {
  makerIds?: string[]; email: string; name: string; phone?: string; city?: string
  delivery: Delivery; gift?: { toName: string; note: string; wrapMakers: string[] }
}
export async function quote(makerIds: string[] | undefined, delivery: Delivery, wrapMakers: string[] = []) {
  const bag = await getBag();
  const groups = bag.groups.filter((g) => !makerIds?.length || makerIds.includes(g.maker.id));
  const rows = groups.map((g) => {
    const wrap = wrapMakers.includes(g.maker.id) && g.maker.giftWrap?.enabled ? g.maker.giftWrap.priceCents : 0;
    const ship = shippingFor(g.maker, g.itemsCents, delivery);
    return { maker: g.maker, lines: g.lines, itemsCents: g.itemsCents, shippingCents: ship, giftWrapCents: wrap, totalCents: g.itemsCents + ship + wrap };
  });
  const sum = (k: 'itemsCents' | 'shippingCents' | 'giftWrapCents' | 'totalCents') => rows.reduce((a, r) => a + r[k], 0);
  return { rows, itemsCents: sum('itemsCents'), shippingCents: sum('shippingCents'), giftWrapCents: sum('giftWrapCents'), totalCents: sum('totalCents'), pieces: rows.reduce((a, r) => a + r.lines.reduce((x, l) => x + l.qty, 0), 0) };
}
export type CheckoutResult = { ok: true; groupId: string } | { ok: false; reason: string };
/** Test mode: no money moves. The real version creates one Stripe PaymentIntent per maker. */
export async function placeOrder(input: CheckoutInput): Promise<CheckoutResult> {
  await ready(); activeHolds();
  const q = await quote(input.makerIds, input.delivery, input.gift?.wrapMakers);
  if (!q.rows.length) return { ok: false, reason: 'Your bag is empty.' };
  for (const r of q.rows) for (const l of r.lines) {
    const p = productOf(l.productId)!;
    if (!buyable(p)) return { ok: false, reason: `${p.title} is no longer available.` };
    if (p.sold || (!p.madeToOrder && p.stock < l.qty)) return { ok: false, reason: `${p.title} just sold out.` };
    if (limited(p) && freeFor(p) < l.qty) return { ok: false, reason: `${p.title} is in someone else’s bag right now.` };
  }
  const groupId = uid('g-');
  let n = Math.max(1042, ...state.orders.map((o) => o.number));
  for (const r of q.rows) {
    n += 1;
    const lines = r.lines.map((l) => ({ productId: l.productId, qty: l.qty, variant: l.variant, product: clone(productOf(l.productId)!) }));
    const days = Math.max(...lines.map((l) => l.product.shipsWithinDays || 1));
    state.orders.unshift({
      id: `o-${n}`, number: n, makerId: r.maker.id, paymentGroupId: groupId, createdAt: new Date().toISOString(), status: 'paid',
      lines, itemsCents: r.itemsCents, shippingCents: r.shippingCents, giftWrapCents: r.giftWrapCents, totalCents: r.totalCents,
      delivery: input.delivery, buyer: { name: input.name || state.me.name, email: input.email, city: input.city || state.me.city },
      gift: input.gift ? { toName: input.gift.toName, note: input.gift.note, wrap: input.gift.wrapMakers.includes(r.maker.id) } : undefined,
      shipBy: ahead(days),
    });
    for (const l of lines) {
      const p = productOf(l.productId)!;
      if (!p.madeToOrder) p.stock = Math.max(0, p.stock - l.qty);
      p.sold = !p.madeToOrder && p.stock <= 0;
      state.holds = state.holds.filter((h) => !(h.pieceId === p.id && h.cartId === MY_CART));
      state.bag = state.bag.filter((b) => b.productId !== p.id);
    }
  }
  if (input.email) state.me.email = input.email;
  if (input.name) state.me.name = input.name.split(' ')[0];
  save(); return { ok: true, groupId };
}
const isMine = (o: Order) => (account ? !!account.email && o.buyer.email === account.email : o.buyer.email === state.me.email || o.buyer.email === DEMO_ME.email);
export async function getOrders(): Promise<(Order & { maker: Maker; reviewed: boolean })[]> {
  await ready();
  return clone(state.orders.filter(isMine).map((o) => ({ ...o, maker: viewMaker(makerOf(o.makerId)!), reviewed: o.lines.every((l) => state.reviews.some((r) => r.orderItemId === `${o.id}:${l.productId}`)) })));
}
export async function getOrderGroup(groupId: string) {
  await ready(); return clone(state.orders.filter((o) => o.paymentGroupId === groupId).map((o) => ({ ...o, maker: viewMaker(makerOf(o.makerId)!) })));
}
/** 14-day returns on ready pieces (not made to order or private/custom). Sends the maker a note. */
export function canReturn(o: Order) {
  return o.status === 'delivered' && !o.returnRequestedAt && !!o.deliveredAt && now() - new Date(o.deliveredAt).getTime() < 14 * DAY && o.lines.every((l) => !l.product.madeToOrder && !l.product.privateFor);
}
export async function requestReturn(orderId: string, reason: string) {
  await ready(); const o = state.orders.find((x) => x.id === orderId); if (!o || !isMine(o) || !canReturn(o)) return false;
  o.returnRequestedAt = new Date().toISOString(); o.returnReason = reason.trim();
  state.messages.push({ id: uid('m'), makerId: o.makerId, fromMe: true, at: o.returnRequestedAt, text: `I’d like to return order #UL-${o.number}${reason.trim() ? `: ${reason.trim()}` : '.'}` });
  save(); return true;
}
/** Only the buyer of a delivered order can review it. */
export async function addReview(orderId: string, productId: string, rating: number, text: string) {
  await ready(); const o = state.orders.find((x) => x.id === orderId);
  if (!o || !isMine(o) || o.status !== 'delivered') return false;
  const key = `${orderId}:${productId}`;
  state.reviews = state.reviews.filter((r) => r.orderItemId !== key);
  state.reviews.push({ id: uid('r'), orderItemId: key, makerId: o.makerId, productId, rating: Math.max(1, Math.min(5, Math.round(rating))), text: text.trim(), who: `${state.me.name}, ${state.me.city}`, createdAt: new Date().toISOString() });
  save(); return true;
}

// ---------- messages and custom requests ----------

/** "Active now" if she was active in the last 15 minutes. */
export function isActive(m: Pick<Maker, 'lastActiveAt'>) { return !!m.lastActiveAt && now() - new Date(m.lastActiveAt).getTime() < 15 * 60e3; }
/** Shown only when she replies within 3 days. */
export function replyLine(m: Pick<Maker, 'name' | 'replyHours'>) {
  if (m.replyHours == null || m.replyHours > 72) return undefined;
  return m.replyHours <= 24 ? `${m.name} usually replies within a day` : `${m.name} usually replies within a few days`;
}
function latestMessages() {
  const latest = new Map<string, ChatMessage>();
  for (const msg of state.messages) {
    if ((msg.buyer ?? MY_CART) === MY_CART) latest.set(msg.makerId, msg);
  }
  return latest;
}
function unread(msg: ChatMessage) {
  return !msg.fromMe && !state.readThreads.includes(`${msg.makerId}:${msg.id}`);
}
export async function getThreads() {
  await chatsReady();
  const latest = latestMessages();
  const out: { maker: Maker; last: ChatMessage; unread: boolean }[] = [];
  for (const m of state.makers) {
    const last = latest.get(m.id);
    if (last) out.push({ maker: clone(viewMaker(m)), last: { ...last }, unread: unread(last) });
  }
  return out.sort((a, b) => b.last.at.localeCompare(a.last.at));
}
export async function getUnreadCount() {
  await chatsReady();
  const latest = latestMessages();
  return state.makers.filter(m => {
    const last = latest.get(m.id);
    return last && unread(last);
  }).length;
}
// Message fields are primitives. Copy the records without serialising every attachment again.
function conversation(makerId: string | null, buyer: string) {
  return state.messages.filter(x => x.makerId === makerId && (x.buyer ?? MY_CART) === buyer).map(x => ({ ...x }));
}
export async function getMessages(makerId: string) { await chatsReady(); return conversation(makerId, MY_CART); }
export async function markThreadRead(makerId: string) {
  await chatsReady();
  const last = latestMessages().get(makerId);
  if (!last || !unread(last)) return;
  if (remote()) {
    chatReads.set(chat.threadKey(makerId, account!.id), new Date().toISOString());
    rebuildChats();
    try { await chat.markRead(makerId, account!.id); } catch (e) { console.warn('[uplift] could not mark the thread read', e); }
    return;
  }
  state.readThreads.push(`${makerId}:${last.id}`); save();
}
/** Live site: can this signed-in buyer write to this shop? (Example shops and your own shop take no messages.) */
export async function chatClosedReason(makerId: string): Promise<'example' | 'own' | null> {
  await ready();
  const m = makerOf(makerId);
  if (m?.isDemo) return 'example';
  if (m && state.myMakerId === m.id) return 'own';
  return null;
}
async function sendLive(makerId: string, buyerId: string, fromBuyer: boolean, text: string, productId?: string, file?: File) {
  const my = chatGen;
  let attachment;
  try { if (file) attachment = await chat.uploadAttachment(file, makerId, buyerId); }
  catch (e) { fail(e, file?.type.startsWith('image/') ? 'Couldn’t upload the photo. Try a JPG or PNG.' : 'Couldn’t upload the file. Try again.'); }
  let row: chat.ChatRow;
  try { row = await chat.insertMessage({ makerId, buyerId, fromBuyer, text: text.trim(), productId, attachment }); }
  catch (e) {
    const msg = (e as { message?: string })?.message ?? '';
    fail(e, /too many/.test(msg) ? 'You’re sending a lot of messages. Wait a minute and try again.'
      : /not open/.test(msg) ? 'This shop isn’t taking messages.' : 'Message could not be sent. Try again.');
  }
  if (my === chatGen) await addChatRows([row!]);
  return account ? chat.toMessage(row!, account.id, chatLinks, chatNames) : null;
}
export async function sendMessage(makerId: string, text: string, productId?: string, imageUrl?: string, document?: { fileName: string; fileUrl: string }, owner = chatOwner, file?: File): Promise<ChatMessage | null> {
  await chatsReady();
  if (owner !== chatOwner) throw new Error('Chat account changed');
  if (LIVE) {
    if (!account) fail(new Error('signed out'), 'Please sign in to send messages.');
    if (!text.trim() && !file) return null;
    return sendLive(makerId, account!.id, true, text, productId, file);
  }
  if (!text.trim() && !imageUrl && !document) return null;
  const msg: ChatMessage = { id: uid('m'), makerId, fromMe: true, text: text.trim(), at: new Date().toISOString(), productId, imageUrl, ...document };
  state.messages.push(msg);
  // A full demo store must leave the attachment in the composer, not silently lose it on reload.
  try { save(!!(document || imageUrl)); }
  catch (error) { state.messages.pop(); throw error; }
  return { ...msg };
}
export const BUDGET_LABEL: Record<BudgetBand, string> = { under_100: 'Under 100€', '100_200': '100–200€', '200_400': '200–400€', not_sure: 'Not sure' };
export async function sendCustomRequest(r: Omit<CustomRequest, 'id' | 'status' | 'createdAt' | 'buyerName'>): Promise<CustomRequest> {
  await ready();
  const req: CustomRequest = { ...r, id: uid('cr'), status: 'sent', createdAt: new Date().toISOString(), buyerName: state.me.name };
  state.requests.unshift(req);
  const when = r.when === 'by_date' && r.date ? ` · by ${r.date}` : ' · no rush';
  const text = `Custom request: ${r.kind}. ${r.text} (${BUDGET_LABEL[r.budget]}${when})`;
  // Live site: requests themselves are still browser-only, but the maker gets the request as a real message.
  if (LIVE) { save(); if (account) await sendLive(r.makerId, account.id, true, text); return clone(req); }
  state.messages.push({ id: uid('m'), makerId: r.makerId, fromMe: true, at: req.createdAt, requestId: req.id, text });
  save(); return clone(req);
}

// ---------- maker applications + admin ----------

/** Old long application form (before Studio v2). Demo only; the live site uses submitShop. */
export async function submitApplication(a: Omit<MakerApplication, 'id' | 'status' | 'createdAt'>): Promise<MakerApplication> {
  await ready();
  if (LIVE) fail(new Error('use submitShop'), 'Please use the new “Open your shop” steps.');
  const app: MakerApplication = { ...a, id: uid('app'), status: 'pending', createdAt: new Date().toISOString() };
  state.applications.unshift(app); save(); return clone(app);
}

export type { ShopInput } from './catalog';
/** Studio v2 "Send to Uplift": the shop is made now (hidden, status applied) with its first 3–10 pieces, and goes to review. */
export async function submitShop(shop: cat.ShopInput): Promise<{ makerId: string }> {
  await ready();
  const pieces = shop.pieces.filter((x) => x.title.trim() && x.imageUrl && x.priceCents > 0);
  if (pieces.length < 3) fail(new Error('3 pieces'), 'Add 3 pieces with a photo, name and price.');
  if (!shop.makesItself) fail(new Error('makes itself'), 'Uplift is only for pieces you make yourself.');
  if (LIVE) {
    if (!account) fail(new Error('signed out'), 'Please sign in first.');
    let out: { makerId: string; applicationId: string };
    try { out = await cat.submitShopRemote({ ...shop, pieces }); } catch (e) {
      const code = (e as { code?: string })?.code;
      fail(e, code === '23505' ? 'You already have a shop. Open Studio to finish it.' : code === '22023' ? 'Something is missing: photo, name, city, what you make, a few words and 3 pieces.' : 'Couldn’t send it. Check your connection and try again.');
    }
    // load the new shop (hidden from everyone else) into this session
    try { const c = await cat.fetchCatalog(account!.id); _setCatalog(c); } catch { /* next refresh brings it */ }
    return { makerId: out!.makerId };
  }
  // demo: same result, in this browser
  const first = shop.name.trim() || 'Maker';
  const slugBase = first.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '') || 'maker';
  let slug = slugBase; let i = 2; while (state.makers.some((m) => m.slug === slug)) slug = `${slugBase}${i++}`;
  const now = new Date().toISOString();
  const maker: Maker = {
    id: slug, slug, name: first, studio: shop.shopName.trim(), city: shop.city.trim(), country: 'LT', categories: shop.categories, pronouns: 'they',
    tagline: '', bio: shop.about.trim(), portraitUrl: shop.portraitUrl, coverUrl: shop.portraitUrl, link: shop.link?.trim() || undefined,
    status: 'applied', followers: 0, shipsInDays: [2, 3], customRequestsOpen: true, collage: [], slideOrder: ['work', 'meet', 'process', 'piece'], lastActiveAt: now,
  };
  state.makers.push(maker);
  pieces.forEach((x, k) => state.products.unshift({
    id: uid('p'), makerId: slug, title: x.title.trim(), description: '', priceCents: Math.round(x.priceCents), currency: 'EUR', images: [x.imageUrl],
    category: shop.categories[0] ?? 'other', materials: [], madeToOrder: false, stock: 1, madeCount: 1, shipsWithinDays: 3, shippingCents: 490,
    status: 'live', createdAt: new Date(Date.now() - k).toISOString(), oneOfAKind: true, sold: false,
  }));
  state.applications.unshift({ id: uid('app'), name: first, email: state.me.email, city: maker.city, country: '', link: maker.link, categories: shop.categories,
    photos: pieces.map((x) => x.imageUrl), about: maker.bio, makesItself: true, status: 'pending', createdAt: now, makerId: slug });
  state.myMakerId = slug; state.payouts[slug] = 'not_connected';
  save(); return { makerId: slug };
}

export async function getApplications() {
  await ready();
  if (LIVE) {
    if (!account) return [];
    try { state.applications = await cat.fetchApplications(); } catch (e) { console.warn('[uplift]', e); }
  }
  return clone(state.applications);
}
/** Admin review: the whole shop as it was sent (hidden makers and their pieces are visible to admins only). */
export async function getShopForReview(makerId: string): Promise<{ maker: Maker; products: Product[] } | null> {
  await ready(); const m = makerOf(makerId); if (!m) return null;
  return clone({ maker: m, products: state.products.filter((p) => p.makerId === makerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) });
}
/** /admin is for admins only (profiles.role; the database checks it again on every approve). Demo: always. */
export async function amIAdmin(): Promise<boolean> {
  await ready();
  if (!LIVE) return true;
  if (!account) return false;
  try { return await cat.fetchIsAdmin(account.id); } catch { return false; }
}
/** Approve: the shop becomes approved (still hidden until Go live). The live site emails the maker (server). */
export async function approveApplication(id: string) {
  await ready();
  if (LIVE) {
    try { await cat.approveRemote(id); } catch (e) { fail(e, 'Couldn’t approve. Are you signed in as an admin?'); }
    const a = state.applications.find((x) => x.id === id); if (a) a.status = 'approved';
    const m = a?.makerId ? makerOf(a.makerId) : undefined; if (m && m.status === 'applied') m.status = 'approved';
    save(); return;
  }
  const a = state.applications.find((x) => x.id === id); if (!a || a.status !== 'pending') return;
  const shop = a.makerId ? makerOf(a.makerId) : undefined;
  if (shop) { if (shop.status === 'applied') shop.status = 'approved'; a.status = 'approved'; save(); return; }
  // an application from before Studio v2 (demo seed): make the shop now and, in the demo, make it yours
  const slugBase = a.name.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '') || 'maker';
  let slug = slugBase; let i = 2; while (state.makers.some((m) => m.slug === slug)) slug = `${slugBase}${i++}`;
  const maker: Maker = {
    id: slug, slug, name: a.name.split(' ')[0], studio: '', city: a.city, country: 'LT', categories: a.categories, pronouns: a.pronouns ?? 'they',
    tagline: '', bio: a.about, portraitUrl: a.photos[0] ?? '/img/studio-table.jpg', coverUrl: a.photos[1] ?? a.photos[0] ?? '/img/studio-table.jpg',
    status: 'approved', followers: 0, shipsInDays: [2, 3], customRequestsOpen: true,
    collage: [], slideOrder: ['work', 'meet', 'process', 'piece'], lastActiveAt: new Date().toISOString(),
  };
  state.makers.push(maker); a.status = 'approved'; a.makerId = maker.id; state.myMakerId = maker.id;
  state.payouts[maker.id] = 'not_connected';
  save();
}
export async function rejectApplication(id: string) {
  await ready();
  if (LIVE) {
    try { await cat.rejectRemote(id); } catch (e) { fail(e, 'Couldn’t reject. Are you signed in as an admin?'); }
  }
  const a = state.applications.find((x) => x.id === id); if (!a || a.status !== 'pending') { save(); return; }
  a.status = 'rejected';
  const m = a.makerId ? makerOf(a.makerId) : undefined; if (m && m.status === 'applied') m.status = 'rejected';
  save();
}

// ---------- studio (maker side) ----------

export async function getMyMaker(): Promise<Maker | null> { await ready(); const m = state.myMakerId && makerOf(state.myMakerId); return m ? clone(viewMaker(m)) : null; }
export async function switchToDemoMaker() { await ready(); if (LIVE) return; state.myMakerId = 'mara'; save(); }
export async function updateMyMaker(patch: Partial<Maker>) {
  await ready(); const m = state.myMakerId && makerOf(state.myMakerId); if (!m) return;
  const { id: _i, slug: _s, status: _st, followers: _f, liveAt: _l, isFollowing: _if, rating: _r, storyWatched: _sw, isDemo: _d, ...rest } = patch;
  const next = { ...rest, lastActiveAt: new Date().toISOString() };
  if (remote()) { try { await cat.saveMaker(m.id, next); } catch (e) { fail(e); } }
  Object.assign(m, next); save();
}
/** Studio v2 checklist (screens 06 While we look, 07 You're in). Go live needs: approved, payouts, photo + name + bio, 3 live pieces. */
export async function getChecklist() {
  await ready(); const m = state.myMakerId ? makerOf(state.myMakerId) : undefined; if (!m) return null;
  const pieces = state.products.filter((p) => p.makerId === m.id && p.status === 'live' && !p.privateFor).length;
  const steps = {
    shop: !!(m.portraitUrl && m.name && m.bio && pieces >= 3),
    video: !!m.video,
    morePieces: pieces >= 6,
    extras: !!(m.giftWrap?.enabled || m.freeShippingFromCents != null),
    payouts: state.payouts[m.id] === 'connected',
  };
  // "Your shop 40%" while we look: shop 40, video 15, more pieces 15, extras 10, payouts 20
  const percent = (steps.shop ? 40 : 0) + (steps.video ? 15 : 0) + (steps.morePieces ? 15 : 0) + (steps.extras ? 10 : 0) + (steps.payouts ? 20 : 0);
  // "Before you go live · 2 of 4": shop, video, payouts, more pieces
  const done = [steps.shop, steps.video, steps.payouts, steps.morePieces].filter(Boolean).length;
  return { status: m.status, steps, pieces, percent, done, canGoLive: m.status === 'approved' && steps.shop && steps.payouts };
}
export async function goLive(): Promise<boolean> {
  const c = await getChecklist(); if (!c?.canGoLive) return false;
  if (remote()) {
    let ok = false;
    try { ok = await cat.goLiveRemote(); } catch (e) { fail(e); }
    if (!ok) return false;   // the database checks the same steps again
  }
  const m = makerOf(state.myMakerId!)!; m.status = 'live'; m.liveAt = new Date().toISOString(); save(); return true;
}
export async function getStudioProducts(): Promise<Product[]> {
  await ready(); return clone(state.products.filter((p) => p.makerId === state.myMakerId).map(view));
}
export async function getMyProduct(id: string): Promise<Product | null> {
  await ready(); const p = productOf(id); return p && p.makerId === state.myMakerId ? clone(view(p)) : null;
}
export async function upsertProduct(p: Partial<Product>): Promise<Product> {
  await ready();
  if (!state.myMakerId) fail(new Error('no studio'), 'Open your studio first.');
  const existing = p.id ? productOf(p.id) : undefined;
  if (existing && existing.makerId !== state.myMakerId) fail(new Error('not yours'), 'This piece isn’t in your studio.');
  const base: Product = existing ?? {
    id: uid('p'), makerId: state.myMakerId!, title: 'Untitled piece', description: '', priceCents: 0, currency: 'EUR', images: [],
    category: 'other', materials: [], madeToOrder: false, stock: 1, madeCount: 1, shipsWithinDays: 3, shippingCents: 490,
    status: 'draft', createdAt: new Date().toISOString(), oneOfAKind: true, sold: false,
  };
  const wasOut = !base.madeToOrder && base.stock <= 0;
  const next = { ...base, ...p, id: base.id, makerId: base.makerId, createdAt: base.createdAt } as Product;
  if (next.madeToOrder) { next.stock = 0; next.madeCount = 0; }
  next.madeCount = next.madeToOrder ? 0 : Math.max(next.madeCount, next.stock, existing ? next.madeCount : next.stock);
  next.oneOfAKind = !next.madeToOrder && next.madeCount === 1;
  next.sold = !next.madeToOrder && next.stock <= 0;
  if (existing && wasOut && next.stock > 0) next.restockedAt = new Date().toISOString();
  if (next.makerSticker === 'one_of_one' && !next.oneOfAKind) next.makerSticker = undefined;   // "1 of 1" only when quantity is 1
  if (next.makerSticker !== 'small_batch') next.batchSize = undefined;
  if (next.makerSticker !== 'made_in_collab') next.collabMakerId = undefined;
  if (!existing && next.status === 'live') next.createdAt = new Date().toISOString();
  if (remote()) { try { await cat.saveProduct(next, !existing); } catch (e) { fail(e); } }
  if (existing) Object.assign(existing, next); else state.products.unshift(next);
  save(); return clone(view(next));
}
export async function deleteProduct(id: string) {
  await ready();
  if (remote() && productOf(id)?.makerId === state.myMakerId) { try { await cat.removeProduct(id); } catch (e) { fail(e, 'Couldn’t delete it. Check your connection and try again.'); } }
  state.products = state.products.filter((p) => !(p.id === id && p.makerId === state.myMakerId));
  state.bag = state.bag.filter((l) => l.productId !== id); save();
}
export async function getStudioOrders(): Promise<Order[]> {
  await ready(); return clone(state.orders.filter((o) => o.makerId === state.myMakerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
}
export async function getStudioOrder(id: string): Promise<Order | null> {
  await ready(); const o = state.orders.find((x) => x.id === id && x.makerId === state.myMakerId); return o ? clone(o) : null;
}
export async function markPacking(orderId: string) {
  await ready(); const o = state.orders.find((x) => x.id === orderId && x.makerId === state.myMakerId); if (o && o.status === 'paid') { o.status = 'packing'; save(); }
}
/** Maker presses "Mark as shipped". In the real version this also releases her payout. */
export async function markShipped(orderId: string, tracking?: string) {
  await ready(); const o = state.orders.find((x) => x.id === orderId && x.makerId === state.myMakerId);
  if (!o || (o.status !== 'paid' && o.status !== 'packing')) return;
  o.status = 'shipped'; o.shippedAt = new Date().toISOString(); if (tracking?.trim()) o.trackingNumber = tracking.trim(); save();
}
/** Demo helper: the parcel arrives (real version: from the carrier's tracking). */
export async function markDelivered(orderId: string) {
  await ready(); const o = state.orders.find((x) => x.id === orderId); if (o && o.status === 'shipped') { o.status = 'delivered'; o.deliveredAt = new Date().toISOString(); save(); }
}
export async function getStats(): Promise<MakerStats> {
  await ready(); const m = state.myMakerId ? makerOf(state.myMakerId) : undefined;
  const s = (m && state.stats[m.id]) || { views: 0, viewsChangePct: 0, saves: 0, savesChange: 0, followers: 0, followersChange: 0, avgReplyHours: 0, weeklySalesCents: [0, 0, 0, 0, 0, 0, 0, 0] };
  return clone({ ...s, followers: m?.followers ?? 0 });
}
export async function getMostLoved(): Promise<Product[]> {
  await ready(); return clone(state.products.filter((p) => p.makerId === state.myMakerId && p.status === 'live').slice(0, 3).map(view));
}
export async function createPost(p: { kind: PostKind; caption: string; imageUrl?: string; seconds?: number; productIds: string[]; showAsStory?: boolean }) {
  await ready(); const m = state.myMakerId && makerOf(state.myMakerId); if (!m) return null;
  const post: Post = { ...p, id: uid('post'), makerId: m.id, createdAt: new Date().toISOString() };
  const video = p.kind === 'video' && p.showAsStory && p.imageUrl ? { posterUrl: p.imageUrl, caption: p.caption, seconds: p.seconds ?? 30, hasCaptions: true } : undefined;
  if (remote()) {
    try { await cat.savePost(post); if (video) await cat.saveMaker(m.id, { video }); } catch (e) { fail(e, 'Couldn’t post it. Check your connection and try again.'); }
  }
  state.posts.unshift(post);
  if (video) m.video = video;
  save(); return clone(post);
}
export async function getStudioRequests() { await ready(); return clone(state.requests.filter((r) => r.makerId === state.myMakerId)); }
/** Studio inbox (v2 · 12 Messages): one thread per buyer. unread = the buyer wrote last and this maker hasn't opened it since. */
export async function getStudioThreads() {
  await chatsReady(); const msgs = state.messages.filter((x) => x.makerId === state.myMakerId);
  const keys = Array.from(new Set(msgs.map((x) => x.buyer ?? MY_CART)));
  const orders = state.orders.filter((o) => o.makerId === state.myMakerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return keys.map((k) => {
    const mine = msgs.filter((x) => (x.buyer ?? MY_CART) === k);
    const last = mine[mine.length - 1];
    const name = k === MY_CART ? state.me.name : mine.find((x) => x.buyerName)?.buyerName ?? 'Buyer';
    const waiting = last.fromMe;
    const read = LIVE && state.myMakerId ? chatReads.get(chat.threadKey(state.myMakerId, k)) : undefined;
    const unread = waiting && (LIVE ? !(read && read >= last.at) : !studioRead.has(`${k}:${last.id}`));
    const request = mine.some((x) => x.requestId || /^Custom request:/.test(x.text));
    const order = orders.find((o) => o.buyer.name === name);
    return { buyer: k, name, last: { ...last }, count: mine.length, waiting, unread, request, orderNo: order ? order.number : undefined };
  }).sort((a, b) => b.last.at.localeCompare(a.last.at));
}
const studioRead = new Set<string>();   // demo only (live: message_reads)
/** Maker opened a thread. */
export async function markStudioThreadRead(buyer: string) {
  await chatsReady(); const mk = state.myMakerId; if (!mk) return;
  const last = conversation(mk, buyer).at(-1); if (!last || !last.fromMe) return;
  if (LIVE && account) {
    const key = chat.threadKey(mk, buyer);
    const read = chatReads.get(key); if (read && read >= last.at) return;
    chatReads.set(key, new Date().toISOString()); listeners.forEach((fn) => fn());
    try { await chat.markRead(mk, buyer); } catch (e) { console.warn('[uplift] could not mark the thread read', e); }
    return;
  }
  if (!studioRead.has(`${buyer}:${last.id}`)) { studioRead.add(`${buyer}:${last.id}`); listeners.forEach((fn) => fn()); }
}
export async function getStudioMessages(buyer: string) {
  await chatsReady(); return conversation(state.myMakerId, buyer);
}
/** Maker answers a buyer (studio side of the same thread). */
export async function replyAsMaker(text: string, buyer: string = MY_CART, file?: File) {
  await chatsReady(); const m = state.myMakerId && makerOf(state.myMakerId);
  if (LIVE) {
    if (!account || !m || buyer === MY_CART || (!text.trim() && !file)) return;
    await sendLive(m.id, buyer, false, text, undefined, file);
    return;
  }
  if (!m || !text.trim()) return;
  state.messages.push({ id: uid('m'), makerId: m.id, buyer: buyer === MY_CART ? undefined : buyer, fromMe: false, text: text.trim(), at: new Date().toISOString() });
  m.lastActiveAt = new Date().toISOString();
  if (buyer === MY_CART) state.requests.filter((r) => r.makerId === m.id && r.status === 'sent').forEach((r) => { r.status = 'replied'; });
  save();
}
/** After a custom request: the maker sends a private listing only that buyer can see and buy. */
export async function sendPrivateListing(requestId: string, l: { title: string; priceCents: number; shipsWithinDays: number; description: string; imageUrl?: string }) {
  await ready(); const r = state.requests.find((x) => x.id === requestId && x.makerId === state.myMakerId); const m = r && makerOf(r.makerId);
  if (!r || !m) return null;
  const p: Product = {
    id: uid('p'), makerId: m.id, title: l.title.trim() || `${r.kind} for ${r.buyerName}`, description: l.description.trim(), subtitle: `Made for ${r.buyerName}`,
    priceCents: l.priceCents, currency: 'EUR', images: [l.imageUrl || r.photos[0] || m.coverUrl], category: m.categories[0], materials: [],
    madeToOrder: false, stock: 1, madeCount: 1, shipsWithinDays: l.shipsWithinDays || 14, shippingCents: 490, status: 'live',
    privateFor: MY_CART, createdAt: new Date().toISOString(), oneOfAKind: true, sold: false,
  };
  state.products.unshift(p);
  r.status = 'agreed'; r.listingId = p.id;
  state.messages.push({ id: uid('m'), makerId: m.id, fromMe: false, text: `Here is your private listing: ${p.title}. Only you can see it.`, at: new Date().toISOString(), listingId: p.id });
  m.lastActiveAt = new Date().toISOString();
  save(); return clone(p);
}
export async function declineRequest(requestId: string) {
  await ready(); const r = state.requests.find((x) => x.id === requestId && x.makerId === state.myMakerId); if (!r) return;
  r.status = 'declined';
  state.messages.push({ id: uid('m'), makerId: r.makerId, fromMe: false, text: 'Thank you for asking! I can’t take this one on right now.', at: new Date().toISOString(), requestId: r.id });
  save();
}
/** Reviews of my studio, and my public reply under one. */
export async function getStudioReviews() { await ready(); return clone(state.reviews.filter((r) => r.makerId === state.myMakerId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => ({ ...r, productTitle: productOf(r.productId)?.title ?? '' }))); }
export async function replyToReview(reviewId: string, text: string) {
  await ready(); const r = state.reviews.find((x) => x.id === reviewId && x.makerId === state.myMakerId); if (!r) return;
  const reply = text.trim().slice(0, 2000) || undefined;
  if (remote()) { try { await cat.saveReviewReply(reviewId, reply); } catch (e) { fail(e); } }
  r.reply = reply; save();
}
export async function getPayouts() { await ready(); return state.myMakerId ? (state.payouts[state.myMakerId] ?? 'not_connected') : 'not_connected'; }
/** Test mode until Stripe Connect is set up (phase 4). Live site: payouts can't be faked, nothing changes. */
export async function connectPayouts() { await ready(); if (LIVE) return; if (state.myMakerId) { state.payouts[state.myMakerId] = 'connected'; save(); } }

/** Images: live site → Supabase Storage (own folder, 1600 px JPEG). Demo → a resized data URL. */
export async function uploadImage(file: File): Promise<string> {
  if (typeof window === 'undefined') return '';
  if (LIVE) {
    await ready();
    if (!account) fail(new Error('signed out'), 'Please sign in to add photos.');
    try { return await cat.uploadPhoto(file, account!.id); } catch (e) { fail(e, 'Couldn’t upload the photo. Try a JPG or PNG under 15 MB.'); }
  }
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, 900 / Math.max(im.width, im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.8);
  } catch { return url; } finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

export { ago, ahead };
