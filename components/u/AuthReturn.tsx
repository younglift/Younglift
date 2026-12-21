'use client';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { demoMode, onAuth, useAuth } from '@/lib/auth';
import { takeIntent } from '@/lib/auth/gate';
import { _setChatOwner, addToBag, getMakers, getProduct, toggleFollow, toggleSave } from '@/lib/data';
import { onSyncProblem } from '@/lib/data/sync';   // also starts the account sync (phase 1)
import { onDataError } from '@/lib/data';
import { toast } from './Toast';

const FLAG = 'uplift-join-welcome';
/** Join sets this right before it sends people back (also before the Google redirect). */
export function markJoined(isNew: boolean) { try { sessionStorage.setItem(FLAG, isNew ? 'new' : 'back'); } catch { /* */ } }

/** After joining: finish the action they started (save, follow, add to bag) and say welcome (screen 24-join-done). */
export default function AuthReturn() {
  const { ready, user } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const busy = useRef(false);
  useEffect(() => onDataError((message) => toast(message)), []);
  // Supabase accounts switch in data/sync. Demo accounts have no sync service.
  useEffect(() => {
    if (demoMode) return onAuth(s => { if (s.ready) _setChatOwner(s.user?.id ?? null); });
  }, []);
  useEffect(() => onSyncProblem((failing) => { if (failing) toast('Can’t reach your account right now. Your changes are kept here and will be saved.'); }), []);
  useEffect(() => {
    if (!ready || !user || busy.current || path?.startsWith('/join')) return;
    let flag: string | null = null;
    try { flag = sessionStorage.getItem(FLAG); } catch { /* */ }
    if (!flag) return;
    busy.current = true;
    try { sessionStorage.removeItem(FLAG); } catch { /* */ }
    const hi = user.firstName ? `${flag === 'new' ? 'Welcome' : 'Welcome back'}, ${user.firstName}!` : 'Welcome!';
    const stash = takeIntent();
    (async () => {
      const it = stash?.intent;
      if (it?.kind === 'save' && it.id) {
        const p = await getProduct(it.id);
        if (p && !p.product.isSaved) await toggleSave(it.id);
        toast(`${hi} Saved.`, { label: 'View', run: () => router.push('/saved') });
      } else if (it?.kind === 'follow' && it.id) {
        const m = (await getMakers()).find((x) => x.id === it.id);
        if (m && !m.isFollowing) await toggleFollow(it.id);
        toast(`${hi} You follow ${m?.name ?? it.title ?? 'her'}.`);
      } else if (it?.kind === 'bag' && it.id) {
        const r = await addToBag({ productId: it.id, qty: 1, variant: it.variant });
        if (r.ok) toast(`${hi} It’s in your bag.`, { label: 'View bag', run: () => router.push('/bag') });
        else toast(`${hi} ${r.reason === 'sold' ? 'Sorry, it just sold.' : r.reason === 'held' ? 'It’s in someone’s bag right now.' : 'Pick a size first.'}`);
      } else toast(hi);
      busy.current = false;
    })();
  }, [ready, user, path, router]);
  return null;
}
