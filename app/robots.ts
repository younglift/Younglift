import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/server/catalog';

// Site audit 2026-12-23: robots.txt and a sitemap. Private and per-person pages stay out.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/studio', '/checkout', '/messages', '/account', '/bag', '/saved', '/following', '/dev', '/api'] },
    sitemap: `${SITE}/sitemap.xml`,
    host: SITE,
  };
}
