'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { getMyMaker, getStudioOrders, getStudioRequests, getStudioThreads } from '@/lib/data';
import { useData } from '@/lib/useData';
import { useIsDesktop } from '@/lib/useIsDesktop';
import Logo from '@/components/u/Logo';
import Icon, { type IconName } from '@/components/u/Icon';
import Sheet from '@/components/u/Sheet';
import Img from '@/components/u/Img';
import s from './studio.module.css';

const on = (path: string, href: string) => (href === '/studio' ? path === '/studio' : path.startsWith(href));
/** Pages with the phone bottom bar (forms have their own header and action). */
const TABS = ['/studio', '/studio/orders', '/studio/messages', '/studio/shop'];

/** Studio v2 navigation (Matas 2026-12-08, screens 08 and 15): phone bar Home · Orders · ＋ · Messages · Your shop,
    the ＋ opens New piece / Video / In progress / Journal. Desktop: the same items in the left menu. */
export default function StudioNav() {
  const path = usePathname() || '/studio';
  const [me] = useData(getMyMaker);
  const [orders] = useData(getStudioOrders);
  const [reqs] = useData(getStudioRequests);
  const [threads] = useData(getStudioThreads);
  const [plus, setPlus] = useState(false);
  const desktop = useIsDesktop();
  if (!me || desktop === undefined) return null;
  const toDo = (orders ?? []).filter((o) => o.status === 'paid' || o.status === 'packing').length;
  const unread = (reqs ?? []).filter((r) => r.status === 'sent').length + (threads ?? []).filter((t) => t.waiting).length;
  const items: { href: string; label: string; icon: IconName; n?: number }[] = [
    { href: '/studio', label: 'Home', icon: 'home' },
    { href: '/studio/orders', label: 'Orders', icon: 'box', n: toDo },
    { href: '/studio/messages', label: 'Messages', icon: 'message', n: unread },
    { href: '/studio/shop', label: 'Your shop', icon: 'bag' },
  ];
  const live = me.status === 'live';
  const tab = (t: (typeof items)[number]) => (
    <Link key={t.href} href={t.href} aria-current={on(path, t.href) ? 'page' : undefined} aria-label={t.n ? `${t.label}, ${t.n} new` : t.label}>
      <span className={s.navIc}><Icon name={t.icon} size={24} filled={on(path, t.href)} />{t.n ? <span className={s.badge} aria-hidden="true">{t.n}</span> : null}</span>
      <span>{t.label}</span>
    </Link>
  );
  return (
    <>
      {!desktop && live && TABS.includes(path) ? (
        <nav aria-label="Studio" className={s.bottom}>
          {tab(items[0])}{tab(items[1])}
          <button type="button" className={s.plusBtn} aria-label="Add" aria-haspopup="dialog" onClick={() => setPlus(true)}><Icon name="plus" size={26} /></button>
          {tab(items[2])}{tab(items[3])}
        </nav>
      ) : null}
      {desktop ? <aside className={`${s.side}`} aria-label="Studio">
        <div className={s.brand}><Link href="/" aria-label="Uplift home" className="tap"><Logo height={26} wordmark /></Link><span className="m lbl">STUDIO</span></div>
        {[...items, { href: '/studio/payouts', label: 'Get paid', icon: 'card' as IconName }].map((t) => (
          <Link key={t.href} href={t.href} aria-current={on(path, t.href) ? 'page' : undefined}><Icon name={t.icon} size={20} /><span>{t.label}</span>{t.n ? <span className={s.n}>{t.n}</span> : null}</Link>
        ))}
        <div className={s.sideFoot}>
          {live ? <button type="button" className="cta" onClick={() => setPlus(true)}>Add a piece or video</button> : null}
          <Link href={`/m/${me.slug}`} className={s.me}><Img small src={me.portraitUrl} alt="" className="u-avatar" /><span className="flex col"><span className="hand">{me.name}</span><span className="m t-meta">View my shop ↗</span></span></Link>
        </div>
      </aside> : null}
      {plus ? <PlusSheet onClose={() => setPlus(false)} /> : null}
    </>
  );
}

/** Studio v2 · 15: what the ＋ adds. */
function PlusSheet({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const rows: { href: string; icon: IconName; t: string; d: string }[] = [
    { href: '/studio/pieces/new', icon: 'plus', t: 'New piece', d: 'Photos, name, price' },
    { href: '/studio/post?kind=video', icon: 'video', t: 'Video', d: 'You at work · shows first in your shop' },
    { href: '/studio/post?kind=in_progress', icon: 'sparkle', t: 'In progress', d: 'A piece you’re making now' },
    { href: '/studio/post?kind=journal', icon: 'doc', t: 'Journal', d: 'A few words to your followers' },
  ];
  return (
    <Sheet title="Add" onClose={onClose}>
      <div className={s.plusList}>
        {rows.map((r) => (
          <button key={r.href} type="button" onClick={() => { onClose(); router.push(r.href); }}>
            <span className={s.plusIc}><Icon name={r.icon} size={22} /></span>
            <span className="grow flex col"><span className={s.plusT}>{r.t}</span><span className="m">{r.d}</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
