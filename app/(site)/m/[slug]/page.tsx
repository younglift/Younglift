import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getMakerPage } from '@/lib/server/catalog';
import { MakerSeo, categoryLabel } from '@/components/u/SeoText';
import MakerView from './MakerView';

// Server page (site audit 2026-12-23): own title and description, real 404, the maker's words in the first HTML.
// The interactive profile is MakerView (client), unchanged.
export const revalidate = 300;
type P = { params: { slug: string } };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await getMakerPage(params.slug);
  if (d === undefined) return {};
  if (d === null || d === 'hidden') return { title: 'Maker', robots: { index: false } };
  const { maker: m } = d;
  const title = `${m.name}${m.studio ? `, ${m.studio}` : ''} · ${m.categories.map(categoryLabel).join(', ')} from ${m.city}`;
  const description = (m.tagline || m.bio || `Handmade ${m.categories.map(categoryLabel).join(', ').toLowerCase()} by ${m.name}.`).slice(0, 160);
  const image = m.portraitUrl || d.pieces[0]?.images[0];
  return {
    title, description,
    alternates: { canonical: `/m/${m.slug}` },
    openGraph: { type: 'profile', title, description, url: `/m/${m.slug}`, images: image ? [{ url: image, alt: m.name }] : undefined },
    twitter: { card: 'summary_large_image', title, description, images: image ? [image] : undefined },
    // example shops stay out of search until real makers replace them (audit: don't make demo pieces easy to index)
    robots: m.isDemo ? { index: false, follow: true } : undefined,
  };
}

export default async function MakerPage({ params }: P) {
  const d = await getMakerPage(params.slug);
  if (d === null) notFound();
  const text = d && d !== 'hidden' ? <MakerSeo maker={d.maker} pieces={d.pieces} /> : undefined;
  return <Suspense fallback={text}><MakerView fallback={text} /></Suspense>;
}
