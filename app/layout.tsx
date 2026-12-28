import type { Metadata, Viewport } from 'next';
// Self-hosted fonts (no network at build time). next/font/google in Next 14 fails on Vercel
// with the current Google Fonts response, so fonts come from Fontsource.
// Direction 07: Rock Salt (hand) + Inter (UI). Old fonts go when the last old screen does.
import '@fontsource/rock-salt/400.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './globals.css';
import './u.css';
import Toaster from '@/components/u/Toast';
import AuthReturn from '@/components/u/AuthReturn';

const DESCRIPTION = 'A community of upcoming makers. Handmade jewellery, ceramics, crochet and more, bought straight from the people who make it.';
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.upliftmakers.com'),   // site audit: previews pointed at the old vercel.app address
  title: { default: 'Uplift · A community of upcoming makers', template: '%s · Uplift' },
  description: DESCRIPTION,
  icons: { icon: '/brand/uplift-logo-black.svg', apple: '/brand/uplift-apple-touch-icon.png' },
  // FIXES 14.4: added to the Home Screen it opens full screen; the photo runs under the clock (pages pad with
  // env(safe-area-inset-top)). Manifest: app/manifest.ts.
  appleWebApp: { capable: true, title: 'Uplift', statusBarStyle: 'black-translucent' },
  openGraph: { type: 'website', siteName: 'Uplift', title: 'Uplift · A community of upcoming makers', description: DESCRIPTION, images: [{ url: '/img/og-uplift.jpg', width: 1200, height: 630, alt: 'A maker’s studio table' }] },
  twitter: { card: 'summary_large_image', title: 'Uplift', description: DESCRIPTION, images: ['/img/og-uplift.jpg'] },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#141517',  /* = --u-graphite (FIXES 14.4): Safari's status-bar strip is graphite, not brown */
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="u-body"><div id="u-wash-root" />{children}<Toaster /><AuthReturn /></body>
    </html>
  );
}
