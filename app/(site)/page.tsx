import { SITE, getPublicCatalog } from '@/lib/server/catalog';
import { CatalogSeo } from '@/components/u/SeoText';
import Discover from './HomeView';

// Server page (site audit 2026-12-23): the first HTML lists the makers and pieces, so search and AI tools that
// don't run JavaScript see what Uplift is. The For you feed (HomeView, client) replaces it when it's ready.
export const revalidate = 300;

const ORG = {
  '@context': 'https://schema.org', '@type': 'Organization', name: 'Uplift', url: SITE, logo: `${SITE}/brand/uplift-apple-touch-icon.png`,
  email: 'info@makerslift.com', description: 'A community of upcoming makers. Handmade pieces bought straight from the people who make them.',
};

export default async function Home() {
  const cat = await getPublicCatalog();
  const text = cat ? (
    <CatalogSeo title="Handmade, straight from upcoming makers"
      intro="Uplift is a community of upcoming makers. Handmade jewellery, ceramics, crochet, prints and more, bought straight from the people who make them."
      makers={cat.makers} pieces={cat.pieces.slice(0, 40)} />
  ) : undefined;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG) }} />
      <Discover fallback={text} />
    </>
  );
}
