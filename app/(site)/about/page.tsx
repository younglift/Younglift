import type { Metadata } from 'next';
import LegalPage from '@/components/u/LegalPage';
import { about } from '@/lib/legal';

export function generateMetadata({ searchParams }: { searchParams: { lang?: string } }): Metadata {
  const lt = searchParams.lang === 'lt';
  return {
    title: lt ? 'Apie Uplift' : 'About Uplift',
    description: lt ? 'Kas valdo Uplift, kas gali parduoti, kiek kainuoja ir kur.' : 'Who runs Uplift, who can sell, what it costs and where makers are.',
    alternates: { canonical: lt ? '/about?lang=lt' : '/about', languages: { en: '/about', lt: '/about?lang=lt' } },
  };
}

export default function Page({ searchParams }: { searchParams: { lang?: string } }) {
  const lang = searchParams.lang === 'lt' ? 'lt' : 'en';
  return <LegalPage lang={lang} path="/about" doc={about(lang)} />;
}
