import type { Metadata } from 'next';
import LegalPage from '@/components/u/LegalPage';
import { terms } from '@/lib/legal';

export const metadata: Metadata = { title: 'Terms · Uplift' };

export default function Page({ searchParams }: { searchParams: { lang?: string } }) {
  const lang = searchParams.lang === 'lt' ? 'lt' : 'en';
  return <LegalPage lang={lang} path="/terms" doc={terms(lang)} />;
}
