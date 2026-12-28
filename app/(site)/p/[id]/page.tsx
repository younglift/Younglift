import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPiecePage, eur, absUrl, SITE } from '@/lib/server/catalog';
import { PieceSeo } from '@/components/u/SeoText';
import ProductView from './ProductView';

// Server page (site audit 2026-12-23): own title, description and preview image, real 404, the piece's words in
// the first HTML, Product data for real makers' pieces. The interactive page is ProductView (client), unchanged.
export const revalidate = 300;
type P = { params: { id: string } };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await getPiecePage(params.id);
  if (d === undefined) return {};
  if (d === null || d === 'hidden') return { title: 'Piece', robots: { index: false } };
  const { piece: p, maker: m } = d;
  const title = `${p.title} by ${m.name}`;
  const description = (p.description || p.subtitle || `${p.title}, handmade by ${m.name} in ${m.city}. ${eur(p.priceCents)}.`).slice(0, 160);
  const image = p.images[0];
  return {
    title, description,
    alternates: { canonical: `/p/${p.id}` },
    openGraph: { title, description, url: `/p/${p.id}`, images: image ? [{ url: image, alt: title }] : undefined },
    twitter: { card: 'summary_large_image', title, description, images: image ? [image] : undefined },
    robots: m.isDemo ? { index: false, follow: true } : undefined,
  };
}

export default async function PiecePage({ params }: P) {
  const d = await getPiecePage(params.id);
  if (d === null) notFound();
  const ok = d && d !== 'hidden' ? d : null;
  // Product + Offer only for real makers' pieces (none for example shops: they are not for sale)
  const jsonLd = ok && !ok.maker.isDemo ? {
    '@context': 'https://schema.org', '@type': 'Product', name: ok.piece.title, description: ok.piece.description || undefined,
    image: ok.piece.images.map(absUrl), category: ok.piece.category, material: ok.piece.materials.join(', ') || undefined,
    brand: { '@type': 'Brand', name: ok.maker.name },
    offers: { '@type': 'Offer', url: `${SITE}/p/${ok.piece.id}`, priceCurrency: 'EUR', price: (ok.piece.priceCents / 100).toFixed(2),
      availability: ok.piece.madeToOrder ? 'https://schema.org/PreOrder' : ok.piece.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/SoldOut',
      seller: { '@type': 'Person', name: ok.maker.name } },
  } : null;
  return (
    <>
      {jsonLd ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} /> : null}
      <ProductView fallback={ok ? <PieceSeo piece={ok.piece} maker={ok.maker} /> : undefined} />
    </>
  );
}
