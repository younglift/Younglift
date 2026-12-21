'use client';
import { useRouter } from 'next/navigation';
import { Fragment, useEffect } from 'react';
import { useAuth } from '@/lib/auth';
import { joinHref, stashIntent, type Intent } from '@/lib/auth/gate';
import Loading from './Loading';

/** Pages that only make sense with an account (messages, saved, profile, checkout, applying to sell, Studio).
 *  Signed out → Join, then straight back to this page (C1). */
export default function RequireAuth({ kind, title, from, children }: { kind: Intent['kind']; title?: string; from?: string; children: React.ReactNode }) {
  const { ready, user } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!ready || user) return;
    const next = location.pathname + location.search + location.hash;
    stashIntent({ kind, title }, next);
    router.replace(joinHref({ kind, title }, next, from));
  }, [ready, user, kind, title, from, router]);
  if (!ready || !user) return <Loading />;
  return <Fragment key={user.id}>{children}</Fragment>;
}
