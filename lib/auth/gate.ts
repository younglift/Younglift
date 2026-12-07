'use client';
// Browse without an account; ask to join only when someone saves, follows, adds to bag, messages or applies to sell
// (C1, docs/design/JOURNEY.md 2026-12-07). After joining they land back where they were and the action is done.
import { usePathname, useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { useAuth } from './index';

export type Intent = {
  kind: 'save' | 'follow' | 'bag' | 'message' | 'sell' | 'profile' | 'checkout' | 'request';
  id?: string;                         // product id (save, bag) or maker id (follow)
  title?: string;                      // piece title or maker name, used in the copy
  variant?: Record<string, string>;    // bag: chosen size
};
type Stash = { intent: Intent; next: string; at: number };

const KEY = 'uplift-join-intent';
const FRESH_MS = 30 * 60e3;

export function stashIntent(intent: Intent, next: string) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ intent, next, at: Date.now() } satisfies Stash)); } catch { /* private mode */ }
}
export function peekIntent(): Stash | null {
  try {
    const v = sessionStorage.getItem(KEY);
    const s = v ? (JSON.parse(v) as Stash) : null;
    return s && Date.now() - s.at < FRESH_MS ? s : null;
  } catch { return null; }
}
export function takeIntent(): Stash | null { const s = peekIntent(); try { sessionStorage.removeItem(KEY); } catch { /* */ } return s; }

/** Only same-site paths, never back to /join itself. */
export function safeNext(n: string | null | undefined, fallback = '/') {
  if (!n || !n.startsWith('/') || n.startsWith('//') || n.startsWith('/join') || n.startsWith('/auth')) return fallback;
  return n;
}

export function joinHref(intent: Intent, next: string, from?: string) {
  const q = new URLSearchParams({ next: safeNext(next), for: intent.kind });
  if (intent.title) q.set('t', intent.title);
  if (from) q.set('from', from);
  return `/join?${q.toString()}`;
}

/** gate(intent, run): signed in → run now; otherwise remember the action and open Join. */
export function useGate() {
  const { ready, user } = useAuth();
  const router = useRouter();
  const path = usePathname() || '/';
  return useCallback((intent: Intent, run: () => void, from?: string) => {
    if (ready && user) { run(); return; }
    const next = typeof window !== 'undefined' ? location.pathname + location.search : path;
    stashIntent(intent, next);
    router.push(joinHref(intent, next, from));
  }, [ready, user, router, path]);
}
