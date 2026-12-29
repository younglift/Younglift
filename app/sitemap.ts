import type { MetadataRoute } from 'next';
import { SITE, getPublicCatalog } from '@/lib/server/catalog';

// Site audit 2026-12-23. Example shops (is_demo) are left out until real makers replace them.
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = ['/', '/explore', '/sell', '/about', '/privacy', '/terms'].map((p) => ({ url: `${SITE}${p}` }));
  const cat = await getPublicCatalog();
  if (!cat) return fixed;
  const real = cat.makers.filter((m) => !m.isDemo);
  const ids = new Set(real.map((m) => m.id));
  return [
    ...fixed,
    ...real.map((m) => ({ url: `${SITE}/m/${m.slug}` })),
    ...cat.pieces.filter((p) => ids.has(p.makerId)).map((p) => ({ url: `${SITE}/p/${p.id}` })),
  ];
}
