import type { MetadataRoute } from 'next';

/** = --u-graphite in app/globals.css (a manifest cannot read CSS variables). Same value as themeColor in layout.tsx. */
const GRAPHITE = '#2a211c';   // = --u-graphite, warm brown since 2026-12-29

/** FIXES 14.4: "Add to Home Screen" opens Uplift full screen. Colours = --u-graphite. Icons are the logo file
    (public/brand/uplift-logo-white.svg) on graphite, rendered to PNG. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Uplift',
    short_name: 'Uplift',
    description: 'A community of upcoming makers. Handmade pieces bought straight from the people who make them.',
    start_url: '/',
    display: 'standalone',
    background_color: GRAPHITE,
    theme_color: GRAPHITE,
    icons: [
      { src: '/brand/uplift-icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/uplift-icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/brand/uplift-apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
