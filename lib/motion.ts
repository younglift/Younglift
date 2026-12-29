'use client';
import { flushSync } from 'react-dom';

/** Run a list change (sort, filter, remove, undo) so items glide to their new places with the browser's view
    transitions (site audit design picks 10 and 11, 2026-12-29). Items opt in with vtName(). Without support,
    or with Reduce Motion on, the change just happens. */
export function moveTransition(update: () => void) {
  const doc = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: (cb: () => void) => unknown }) : null;
  const calm = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc?.startViewTransition || calm) { update(); return; }
  doc.startViewTransition(() => flushSync(update));
}

/** A view-transition-name for one list item (unique on the page; letters, digits, - and _ only). */
export const vtName = (kind: string, id: string) => ({ viewTransitionName: `${kind}-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}` }) as React.CSSProperties;

/** Like moveTransition, for a change the page shows only after the data layer answers (bag remove and Undo):
    the old picture stays until the new rows have rendered, then they glide. */
export function moveTransitionAsync(update: () => Promise<unknown>) {
  const doc = typeof document !== 'undefined' ? (document as Document & { startViewTransition?: (cb: () => Promise<void>) => unknown }) : null;
  const calm = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (!doc?.startViewTransition || calm) { void update(); return; }
  doc.startViewTransition(async () => { await update(); await new Promise((ok) => setTimeout(ok, 80)); });
}
