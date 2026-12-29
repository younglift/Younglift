import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPublicCatalog } from '@/lib/server/catalog';
import { PieceList, categoryLabel } from '@/components/u/SeoText';
import CategoryView from './CategoryView';

const CATS = ['jewelry', 'ceramics', 'crochet', 'clothing', 'accessories', 'home', 'prints', 'leather', 'wood', 'other'];
export const revalidate = 300;
type P = { params: { category: string } };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  if (!CATS.includes(params.category)) return { robots: { index: false } };
  const label = categoryLabel(params.category);
  return {
    title: `Handmade ${label.toLowerCase()}`,
    description: `Handmade ${label.toLowerCase()} from upcoming makers, bought straight from the people who make it.`,
    alternates: { canonical: `/explore/${params.category}` },
  };
}

export default async function CategoryPage({ params }: P) {
  if (!CATS.includes(params.category)) notFound();
  const cat = await getPublicCatalog();
  const pieces = cat?.pieces.filter((p) => p.category === params.category) ?? [];
  const makers = new Map((cat?.makers ?? []).map((m) => [m.id, m]));
  return <CategoryView fallback={cat ? <PieceList pieces={pieces} makers={makers} /> : undefined} />;
}
