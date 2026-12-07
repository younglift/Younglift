import type { Metadata } from 'next';
import { Suspense } from 'react';
import Loading from '@/components/u/Loading';
import JoinFlow from './JoinFlow';

export const metadata: Metadata = { title: 'Join', robots: { index: false } };

/** C1 · Join Uplift: one account for buyers and makers, no password (docs/design/screens/20-join … 24-join-done). */
export default function JoinPage() {
  return <Suspense fallback={<Loading />}><JoinFlow /></Suspense>;
}
