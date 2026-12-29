// Server components: the page's words in the first HTML (site audit 2026-12-23: search engines and AI tools
// that don't run JavaScript got empty pages). Shown until the interactive view has its data, then replaced by it.
// Plain markup on the existing u.css classes and --u-* tokens; no new look.
import Link from 'next/link';
import type { PubMaker, PubPiece } from '@/lib/server/catalog';
import { eur } from '@/lib/server/catalog';

const LABEL: Record<string, string> = {
  jewelry: 'Jewellery', ceramics: 'Ceramics', crochet: 'Knit & crochet', clothing: 'Clothing', accessories: 'Accessories',
  home: 'Home', prints: 'Prints', leather: 'Leather', wood: 'Wood', other: 'Other',
};
export const categoryLabel = (c: string) => LABEL[c] ?? c;
const place = (m: PubMaker) => [m.city, m.country === 'LT' ? 'Lithuania' : m.country === 'LV' ? 'Latvia' : m.country === 'EE' ? 'Estonia' : m.country === 'DE' ? 'Germany' : m.country === 'PL' ? 'Poland' : m.country].filter(Boolean).join(', ');

const list = { listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 8 } as const;

export function PieceList({ pieces, makers }: { pieces: PubPiece[]; makers?: Map<string, PubMaker> }) {
  if (!pieces.length) return null;
  return (
    <ul style={list}>
      {pieces.map((p) => {
        const m = makers?.get(p.makerId);
        return <li key={p.id}><Link href={`/p/${p.id}`}>{p.title}</Link><span className="m"> · {eur(p.priceCents)}{m ? ` · by ${m.name}` : ''}</span></li>;
      })}
    </ul>
  );
}

export function MakerSeo({ maker: m, pieces }: { maker: PubMaker; pieces: PubPiece[] }) {
  return (
    <main className="u-page">
      <h1 className="hand t-22">{m.name}</h1>
      <p className="m t-meta">{m.isDemo ? 'Example shop · ' : ''}{m.studio ? `${m.studio} · ` : ''}{place(m)} · {m.categories.map(categoryLabel).join(', ')}</p>
      {m.tagline ? <p>{m.tagline}</p> : null}
      {m.bio ? <p>{m.bio}</p> : null}
      {pieces.length ? <h2 className="t-meta">Works by {m.name}</h2> : null}
      <PieceList pieces={pieces} />
    </main>
  );
}

export function PieceSeo({ piece: p, maker: m }: { piece: PubPiece; maker: PubMaker }) {
  return (
    <main className="u-page">
      <h1 className="t-22">{p.title}</h1>
      <p className="m t-meta">{eur(p.priceCents)} · {p.madeToOrder ? 'Made to order' : p.stock > 0 ? 'Ready to ship' : 'Sold'}{p.materials.length ? ` · ${p.materials.join(', ')}` : ''}</p>
      {p.subtitle ? <p>{p.subtitle}</p> : null}
      {p.description ? <p>{p.description}</p> : null}
      <p>Made by <Link href={`/m/${m.slug}`}>{m.name}</Link>{m.isDemo ? ' (example shop)' : ''}, {place(m)}.</p>
    </main>
  );
}

export function CatalogSeo({ title, intro, makers, pieces }: { title: string; intro: string; makers: PubMaker[]; pieces: PubPiece[] }) {
  const byId = new Map(makers.map((m) => [m.id, m]));
  return (
    <main className="u-page">
      <h1 className="t-22">{title}</h1>
      <p>{intro}</p>
      {makers.length ? <h2 className="t-meta">Makers</h2> : null}
      <ul style={list}>
        {makers.map((m) => <li key={m.id}><Link href={`/m/${m.slug}`}>{m.name}</Link><span className="m"> · {m.isDemo ? 'Example shop · ' : ''}{place(m)} · {m.categories.map(categoryLabel).join(', ')}</span></li>)}
      </ul>
      {pieces.length ? <h2 className="t-meta">Pieces</h2> : null}
      <PieceList pieces={pieces} makers={byId} />
      <p><Link href="/sell">Sell on Uplift</Link> · <Link href="/about">About Uplift</Link></p>
    </main>
  );
}
