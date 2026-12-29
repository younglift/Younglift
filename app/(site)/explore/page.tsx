import type { Metadata } from 'next';
import { getPublicCatalog } from '@/lib/server/catalog';
import { CatalogSeo } from '@/components/u/SeoText';
import ExploreView from './ExploreView';

export const revalidate = 300;
export const metadata: Metadata = {
  title: 'Search handmade pieces',
  description: 'Search handmade jewellery, ceramics, crochet, prints and more from upcoming makers on Uplift.',
  alternates: { canonical: '/explore' },
};

export default async function ExplorePage() {
  const cat = await getPublicCatalog();
  return <ExploreView fallback={cat ? <CatalogSeo title="Search" intro="Handmade pieces from upcoming makers, by category." makers={cat.makers} pieces={cat.pieces.slice(0, 60)} /> : undefined} />;
}
