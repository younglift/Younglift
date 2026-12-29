import type { Metadata } from 'next';
import LegalPage from '@/components/u/LegalPage';
import { terms } from '@/lib/legal';

// Lithuanian version: its own title, canonical and language links (site audit)
export function generateMetadata({ searchParams }: { searchParams: { lang?: string } }): Metadata {
  const lt = searchParams.lang === 'lt';
  return {
    title: lt ? 'Naudojimosi taisyklės' : 'Terms',
    alternates: { canonical: lt ? '/terms?lang=lt' : '/terms', languages: { en: '/terms', lt: '/terms?lang=lt' } },
  };
}

export default function Page({ searchParams }: { searchParams: { lang?: string } }) {
  const lang = searchParams.lang === 'lt' ? 'lt' : 'en';
  return <LegalPage lang={lang} path="/terms" doc={terms(lang)} />;
}
