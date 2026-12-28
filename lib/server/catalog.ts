// SERVER ONLY. The public catalog for server-rendered text, page titles, the sitemap and real 404s
// (site audit 2026-12-23: search engines and AI tools got empty pages).
// Reads what any visitor may see (RLS: live makers and their public live pieces) with the publishable key,
// cached for 5 minutes. `exists*` use the secret key only to tell "no such page" (404) from
// "not public yet" (a maker looking at her own hidden shop), and read nothing else.
// (server only: imported by server components and route handlers, never by a client component)

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SECRET = process.env.SUPABASE_SERVICE_ROLE_KEY;
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.upliftmakers.com').replace(/\/$/, '');
/** False in the browser-only demo (no Supabase): pages then render as before, without server data. */
export const HAS_DB = !!(URL && KEY);

export type PubMaker = {
  id: string; slug: string; name: string; studio: string; city: string; country: string; categories: string[];
  tagline: string; bio: string; portraitUrl: string; isDemo: boolean;
};
export type PubPiece = {
  id: string; makerId: string; title: string; subtitle: string; description: string; priceCents: number;
  images: string[]; category: string; materials: string[]; madeToOrder: boolean; stock: number;
};

const s = (v: unknown) => (typeof v === 'string' ? v : '');
const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
const toMaker = (r: Record<string, unknown>): PubMaker => ({
  id: s(r.id), slug: s(r.slug), name: s(r.name), studio: s(r.studio), city: s(r.city), country: s(r.country),
  categories: strs(r.categories), tagline: s(r.tagline), bio: s(r.bio), portraitUrl: s(r.portrait_url), isDemo: r.is_demo === true,
});
const toPiece = (r: Record<string, unknown>): PubPiece => ({
  id: s(r.id), makerId: s(r.maker_id), title: s(r.title), subtitle: s(r.subtitle), description: s(r.description),
  priceCents: typeof r.price_cents === 'number' ? r.price_cents : 0, images: strs(r.images), category: s(r.category),
  materials: strs(r.materials), madeToOrder: r.made_to_order === true, stock: typeof r.stock === 'number' ? r.stock : 0,
});

async function rest(path: string, key = KEY, revalidate: number | false = 300): Promise<Record<string, unknown>[] | null> {
  if (!URL || !key) return null;
  try {
    const res = await fetch(`${URL}/rest/v1/${path}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      ...(revalidate === false ? { cache: 'no-store' as const } : { next: { revalidate } }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data : null;
  } catch { return null; }
}

const MAKER_COLS = 'id,slug,name,studio,city,country,categories,tagline,bio,portrait_url,is_demo';
const PIECE_COLS = 'id,maker_id,title,subtitle,description,price_cents,images,category,materials,made_to_order,stock';

/** Live makers and their public live pieces. null when the database could not be read. */
export async function getPublicCatalog(): Promise<{ makers: PubMaker[]; pieces: PubPiece[] } | null> {
  const [m, p] = await Promise.all([
    rest(`makers?select=${MAKER_COLS}&status=eq.live&order=created_at.asc&limit=2000`),
    rest(`products?select=${PIECE_COLS}&status=eq.live&private_for=is.null&order=created_at.desc&limit=5000`),
  ]);
  if (!m || !p) return null;
  const makers = m.map(toMaker);
  const live = new Set(makers.map((x) => x.id));
  return { makers, pieces: p.map(toPiece).filter((x) => live.has(x.makerId)) };
}

export type MakerPage = { maker: PubMaker; pieces: PubPiece[] };
/** undefined: can't tell (no database, or it didn't answer). null: no such maker. 'hidden': exists, not public. */
export async function getMakerPage(slug: string): Promise<MakerPage | null | 'hidden' | undefined> {
  if (!HAS_DB) return undefined;
  if (!/^[a-z0-9-]{1,60}$/i.test(slug)) return null;
  const m = await rest(`makers?select=${MAKER_COLS}&slug=eq.${encodeURIComponent(slug)}&status=eq.live&limit=1`);
  if (!m) return undefined;
  if (!m.length) return (await exists('makers', 'slug', slug)) ? 'hidden' : null;
  const maker = toMaker(m[0]);
  const p = await rest(`products?select=${PIECE_COLS}&maker_id=eq.${encodeURIComponent(maker.id)}&status=eq.live&private_for=is.null&order=created_at.desc&limit=500`);
  return { maker, pieces: (p ?? []).map(toPiece) };
}

export type PiecePage = { piece: PubPiece; maker: PubMaker };
export async function getPiecePage(id: string): Promise<PiecePage | null | 'hidden' | undefined> {
  if (!HAS_DB) return undefined;
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) return null;
  const p = await rest(`products?select=${PIECE_COLS}&id=eq.${encodeURIComponent(id)}&status=eq.live&private_for=is.null&limit=1`);
  if (!p) return undefined;
  if (!p.length) return (await exists('products', 'id', id)) ? 'hidden' : null;
  const piece = toPiece(p[0]);
  const m = await rest(`makers?select=${MAKER_COLS}&id=eq.${encodeURIComponent(piece.makerId)}&status=eq.live&limit=1`);
  if (!m) return undefined;
  if (!m.length) return 'hidden';
  return { piece, maker: toMaker(m[0]) };
}

/** Does a row exist at all (any status)? Without the secret key we can't tell, so we say yes (no false 404s). */
async function exists(table: 'makers' | 'products', col: string, value: string): Promise<boolean> {
  if (!SECRET) return true;
  const r = await rest(`${table}?select=${col}&${col}=eq.${encodeURIComponent(value)}&limit=1`, SECRET, false);
  return r === null ? true : r.length > 0;
}

export const eur = (cents: number) => `€${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
export const absUrl = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE}${path.startsWith('/') ? '' : '/'}${path}`);
