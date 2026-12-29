import type { Metadata } from 'next';
import LegalPage from '@/components/u/LegalPage';
import { privacy } from '@/lib/legal';

// Lithuanian version: its own title, canonical and language links (site audit)
export function generateMetadata({ searchParams }: { searchParams: { lang?: string } }): Metadata {
  const lt = searchParams.lang === 'lt';
  return {
    title: lt ? 'Privatumo politika' : 'Privacy policy',
    alternates: { canonical: lt ? '/privacy?lang=lt' : '/privacy', languages: { en: '/privacy', lt: '/privacy?lang=lt' } },
  };
}

export default function Page({ searchParams }: { searchParams: { lang?: string } }) {
  const lang = searchParams.lang === 'lt' ? 'lt' : 'en';
  return <LegalPage lang={lang} path="/privacy" doc={privacy(lang)} />;
}
