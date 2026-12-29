'use client';
// Phase 2 (2026-12-08): the catalog (makers, pieces, posts, reviews) and maker applications live in Supabase
// (supabase/migrations/0003–0005). This file only talks to Supabase and maps rows <-> the app's types (lib/types.ts).
// The rules (stickers, feed order, holds) stay in ./mock, which keeps the catalog in memory.
import type { Category, Maker, MakerApplication, Post, Product, Review } from '@/lib/types';
import { supabase } from '@/lib/auth/supabase';

type Row = Record<string, unknown>;
const s = (x: unknown, d = '') => (typeof x === 'string' ? x : d);
const n = (x: unknown, d = 0) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
const arr = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === 'string') : []);
const opt = <T>(x: unknown) => (x === null || x === undefined ? undefined : (x as T));

async function sbOrThrow() { const sb = await supabase(); if (!sb) throw new Error('Supabase is not configured'); return sb; }
const check = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

// ---------- rows -> app ----------

export function toMaker(r: Row, followers: number): Maker & { ownerId?: string; payoutsConnected: boolean } {
  return {
    id: s(r.id), slug: s(r.slug), name: s(r.name), studio: s(r.studio), city: s(r.city), country: s(r.country, 'LT') as Maker['country'],
    categories: arr(r.categories) as Category[], pronouns: (s(r.pronouns, 'they') as Maker['pronouns']),
    tagline: s(r.tagline), bio: s(r.bio), portraitUrl: s(r.portrait_url), coverUrl: s(r.cover_url),
    video: opt<Maker['video']>(r.video), status: (['applied', 'approved', 'live', 'rejected'].includes(s(r.status)) ? s(r.status) : 'applied') as Maker['status'], liveAt: opt<string>(r.live_at),
    followers, shipsInDays: [n(r.ships_min, 2), n(r.ships_max, 3)], replyHours: opt<number>(r.reply_hours),
    lastActiveAt: opt<string>(r.last_active_at), customRequestsOpen: r.custom_requests_open !== false,
    giftWrap: opt<Maker['giftWrap']>(r.gift_wrap), freeShippingFromCents: opt<number>(r.free_shipping_from_cents),
    collage: arr(r.collage), slideOrder: arr(r.slide_order) as Maker['slideOrder'], thankYouNote: s(r.thank_you_note) || undefined, link: opt<string>(r.link), isDemo: r.is_demo === true || undefined,
    ownerId: opt<string>(r.owner_id), payoutsConnected: r.payouts_connected === true,
  };
}
/** `me` = the signed-in buyer's id: a private listing made for them is marked 'me' (the data layer's own id for "this buyer"). */
export function toProduct(r: Row, me?: string): Product {
  const madeToOrder = r.made_to_order === true; const stock = n(r.stock, 0); const madeCount = n(r.made_count, 0);
  const pf = opt<string>(r.private_for);
  return {
    id: s(r.id), makerId: s(r.maker_id), title: s(r.title), description: s(r.description), subtitle: opt<string>(r.subtitle),
    priceCents: n(r.price_cents), currency: 'EUR', images: arr(r.images), hero: opt<Product['hero']>(r.hero),
    category: s(r.category, 'other') as Category, kind: opt<string>(r.kind), materials: arr(r.materials), sizes: opt<Product['sizes']>(r.sizes),
    madeToOrder, stock, madeCount, shipsWithinDays: n(r.ships_within_days, 3), shippingCents: n(r.shipping_cents, 490),
    makerSticker: opt<Product['makerSticker']>(r.maker_sticker), batchSize: opt<number>(r.batch_size), collabMakerId: opt<string>(r.collab_maker_id),
    status: s(r.status) === 'live' ? 'live' : 'draft', privateFor: pf ? (pf === me ? 'me' : pf) : undefined,
    createdAt: s(r.created_at), restockedAt: opt<string>(r.restocked_at),
    oneOfAKind: !madeToOrder && madeCount === 1, sold: !madeToOrder && stock <= 0,
  };
}
const toPost = (r: Row): Post => ({ id: s(r.id), makerId: s(r.maker_id), kind: s(r.kind, 'journal') as Post['kind'], caption: s(r.caption), imageUrl: opt<string>(r.image_url), seconds: opt<number>(r.seconds), productIds: arr(r.product_ids), showAsStory: r.show_as_story === true, createdAt: s(r.created_at) });
const toReview = (r: Row): Review => ({ id: s(r.id), orderItemId: s(r.order_item_id), makerId: s(r.maker_id), productId: s(r.product_id), rating: n(r.rating, 5), text: s(r.text), who: s(r.who), createdAt: s(r.created_at), reply: opt<string>(r.reply) });
const toApplication = (r: Row): MakerApplication => ({ id: s(r.id), name: s(r.name), email: s(r.email), city: s(r.city), country: s(r.country), link: opt<string>(r.link), categories: arr(r.categories) as Category[], photos: arr(r.photos), about: s(r.about), makesItself: r.makes_itself === true, pronouns: opt<MakerApplication['pronouns']>(r.pronouns), status: s(r.status, 'pending') as MakerApplication['status'], createdAt: s(r.created_at), makerId: opt<string>(r.maker_id) });

// ---------- app -> rows (only what the person may change) ----------

const makerCols: Partial<Record<keyof Maker, string>> = {
  name: 'name', studio: 'studio', city: 'city', country: 'country', categories: 'categories', pronouns: 'pronouns', tagline: 'tagline', bio: 'bio',
  portraitUrl: 'portrait_url', coverUrl: 'cover_url', video: 'video', customRequestsOpen: 'custom_requests_open', giftWrap: 'gift_wrap',
  freeShippingFromCents: 'free_shipping_from_cents', collage: 'collage', slideOrder: 'slide_order', thankYouNote: 'thank_you_note', lastActiveAt: 'last_active_at', link: 'link',
};
export function makerPatchRow(patch: Partial<Maker>): Row {
  const row: Row = {};
  (Object.keys(patch) as (keyof Maker)[]).forEach((k) => {
    const col = makerCols[k]; if (!col) return;
    const v = patch[k];
    row[col] = k === 'thankYouNote' ? (v ?? '') : v === undefined ? null : v;
  });
  if (patch.shipsInDays) { row.ships_min = patch.shipsInDays[0]; row.ships_max = patch.shipsInDays[1]; }
  return row;
}
export function productRow(p: Product): Row {
  return {
    id: p.id, maker_id: p.makerId, title: p.title, subtitle: p.subtitle ?? null, description: p.description, price_cents: Math.round(p.priceCents),
    images: p.images, hero: p.hero ?? null, category: p.category, kind: p.kind ?? null, materials: p.materials, sizes: p.sizes ?? null,
    made_to_order: p.madeToOrder, stock: p.stock, made_count: p.madeCount, ships_within_days: p.shipsWithinDays, shipping_cents: p.shippingCents,
    maker_sticker: p.makerSticker ?? null, batch_size: p.batchSize ?? null, collab_maker_id: p.collabMakerId ?? null, status: p.status,
    created_at: p.createdAt, restocked_at: p.restockedAt ?? null,
  };
}

// ---------- reads ----------

export type Catalog = { makers: (Maker & { ownerId?: string; payoutsConnected: boolean })[]; products: Product[]; posts: Post[]; reviews: Review[] };

/** Everything this visitor may see (RLS): live makers and their live pieces, plus a signed-in maker's own drafts. */
export async function fetchCatalog(me?: string): Promise<Catalog> {
  const sb = await sbOrThrow();
  const [m, p, po, r, f] = await Promise.all([
    sb.from('makers').select('*').order('created_at', { ascending: true }).limit(2000),
    sb.from('products').select('*').order('created_at', { ascending: false }).limit(5000),
    sb.from('posts').select('*').order('created_at', { ascending: false }).limit(2000),
    sb.from('reviews').select('*').order('created_at', { ascending: false }).limit(5000),
    sb.rpc('maker_follower_counts'),
  ]);
  [m, p, po, r, f].forEach(check);
  const counts = new Map(((f.data ?? []) as { maker_id: string; followers: number }[]).map((x) => [x.maker_id, Number(x.followers)]));
  const demo = new Set((m.data ?? []).filter((row) => row.is_demo === true).map((row) => String(row.id)));
  return {
    makers: (m.data ?? []).map((row) => toMaker(row, counts.get(String(row.id)) ?? n(row.followers_base))),
    products: (p.data ?? []).map((row) => toProduct(row, me)),
    posts: (po.data ?? []).map(toPost),
    reviews: (r.data ?? []).map(toReview).filter((x) => !demo.has(x.makerId)),   // seeded reviews of example shops stay hidden
  };
}
export async function fetchApplications(): Promise<MakerApplication[]> {
  const sb = await sbOrThrow();
  const r = check(await sb.from('maker_applications').select('*').order('created_at', { ascending: false }).limit(500));
  return (r.data ?? []).map(toApplication);
}
/** Admin? (profiles.role). False when signed out. */
export async function fetchIsAdmin(me: string): Promise<boolean> {
  const sb = await sbOrThrow();
  const r = await sb.from('profiles').select('role').eq('id', me).maybeSingle();
  return r.data?.role === 'admin';
}

// ---------- writes (each throws on failure; the data layer applies the change only after it succeeded) ----------

export async function saveMaker(id: string, patch: Partial<Maker>) {
  const row = makerPatchRow(patch); if (!Object.keys(row).length) return;
  const sb = await sbOrThrow();
  const r = check(await sb.from('makers').update(row).eq('id', id).select('id'));
  if (!r.data?.length) throw new Error('not allowed');
}
export async function saveProduct(p: Product, isNew: boolean) {
  const sb = await sbOrThrow();
  const row = productRow(p);
  const r = isNew ? check(await sb.from('products').insert(row).select('id')) : check(await sb.from('products').update(row).eq('id', p.id).select('id'));
  if (!r.data?.length) throw new Error('not allowed');
}
export async function removeProduct(id: string) {
  const sb = await sbOrThrow();
  check(await sb.from('products').delete().eq('id', id));
}
export async function savePost(p: Post) {
  const sb = await sbOrThrow();
  check(await sb.from('posts').insert({ id: p.id, maker_id: p.makerId, kind: p.kind, caption: p.caption, image_url: p.imageUrl ?? null, seconds: p.seconds ?? null, product_ids: p.productIds, show_as_story: !!p.showAsStory, created_at: p.createdAt }));
}
export async function saveReviewReply(id: string, reply: string | undefined) {
  const sb = await sbOrThrow();
  const r = check(await sb.from('reviews').update({ reply: reply ?? null }).eq('id', id).select('id'));
  if (!r.data?.length) throw new Error('not allowed');
}
export async function goLiveRemote(): Promise<boolean> {
  const sb = await sbOrThrow();
  const r = check(await sb.rpc('go_live'));
  return r.data === true;
}
export type ShopInput = {
  name: string; shopName: string; city: string; categories: Category[]; portraitUrl: string; about: string; link?: string
  pieces: { title: string; priceCents: number; imageUrl: string }[]; makesItself: boolean
}
/** Studio v2 "Send to Uplift": the shop (hidden), its first pieces and the application, in one database call (submit_shop). */
export async function submitShopRemote(shop: ShopInput): Promise<{ makerId: string; applicationId: string }> {
  const sb = await sbOrThrow();
  const r = check(await sb.rpc('submit_shop', {
    shop: { name: shop.name, shopName: shop.shopName, city: shop.city, categories: shop.categories, portraitUrl: shop.portraitUrl, about: shop.about, link: shop.link ?? '' },
    pieces: shop.pieces.map((p) => ({ title: p.title, priceCents: Math.round(p.priceCents), imageUrl: p.imageUrl })),
    makes_itself: shop.makesItself,
  }));
  const out = r.data as { makerId: string; applicationId: string };
  // "we got it" email from our server, to the sign-in address; a failure here doesn't undo anything
  fetch('/api/applications/received', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: out.applicationId }) }).catch(() => { /* best effort */ });
  return out;
}
export async function approveRemote(id: string): Promise<string | null> {
  const res = await fetch('/api/admin/approve', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body?.reason || `approve failed (${res.status})`);
  return typeof body.makerId === 'string' ? body.makerId : null;
}
export async function rejectRemote(id: string) {
  const sb = await sbOrThrow();
  check(await sb.rpc('reject_application', { app: id }));
}

/** Photo upload to Storage (bucket media, own folder). Resized to 1600 px, JPEG. Returns the public URL. */
export async function uploadPhoto(file: File, me: string): Promise<string> {
  const sb = await sbOrThrow();
  const blob = await resize(file, 1600, 0.85);
  const name = `${me}/${crypto.randomUUID()}.jpg`;
  check(await sb.storage.from('media').upload(name, blob, { contentType: 'image/jpeg', cacheControl: '31536000', upsert: false }));
  return sb.storage.from('media').getPublicUrl(name).data.publicUrl;
}
export async function resize(file: File, max: number, q: number): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const k = Math.min(1, max / Math.max(im.width, im.height));
    const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q));
    if (!b) throw new Error('could not read the photo');
    return b;
  } finally { URL.revokeObjectURL(url); }
}
