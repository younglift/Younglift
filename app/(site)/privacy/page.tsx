import type { Metadata } from 'next';
import LegalPage from '@/components/u/LegalPage';
import { privacy } from '@/lib/legal';

export const metadata: Metadata = { title: 'Privacy policy · Uplift' };

export default function Page({ searchParams }: { searchParams: { lang?: string } }) {
  const lang = searchParams.lang === 'lt' ? 'lt' : 'en';
  return <LegalPage lang={lang} path="/privacy" doc={privacy(lang)} />;
}
