'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getChecklist, getMyMaker, goLive } from '@/lib/data';
import { useData } from '@/lib/useData';
import { toast } from '@/components/u/Toast';
import Loading from '@/components/u/Loading';
import Img from '@/components/u/Img';
import Icon, { type IconName } from '@/components/u/Icon';
import v from '@/components/u/v2.module.css';

/** Studio v2 before going live (Matas 2026-12-08): 6 While we look (applied), 7 You're in (approved), or not this time (rejected). */
export default function Checklist() {
  const router = useRouter();
  const [me] = useData(getMyMaker);
  const [c] = useData(getChecklist);
  if (!me || !c) return <Loading />;

  const Row = ({ done, href, icon, t, d }: { done: boolean; href: string; icon: IconName; t: string; d: string }) => (
    <Link href={href} className={`${v.row} ${done ? v.done : ''}`}>
      <span className={v.ic}><Icon name={done ? 'check' : icon} /></span>
      <span className={v.rowText}><span>{t}</span>{done ? null : <small>{d}</small>}</span>
      {done ? null : <span className={v.chev}><Icon name="chevron" size={16} /></span>}
    </Link>
  );

  if (me.status === 'rejected') return (
    <><div className={v.bg} /><main className={v.page}>
      <div className={v.center}><Img small src={me.portraitUrl} alt="" className={v.avatar} /><h1 className={v.big}>Not this time</h1>
        <p className={v.hint}>Thank you for showing us your work, {me.name}. Uplift is small and we can’t take every shop right now.</p></div>
      <div className={v.card}><span className={v.hint}>Questions? Write to us at info@makerslift.com.</span></div>
    </main></>
  );

  if (me.status === 'live') return (
    <><div className={v.bg} /><main className={v.page}>
      <div className={v.center}><Img small src={me.portraitUrl} alt="" className={v.avatar} /><h1 className={v.big}>You’re live, {me.name}!</h1><p className={v.hint}>Buyers can find your shop now.</p></div>
      <Link href="/studio" className={`cta ${v.cta}`}>Open Studio</Link>
    </main></>
  );

  if (me.status === 'applied') {
    const reply = new Date(Date.now() + 3 * 864e5).toLocaleDateString('en-GB', { weekday: 'long' });
    return (
      <><div className={v.bg} /><main className={v.page}>
        <div className={v.center}>
          <Img small src={me.portraitUrl} alt="" className={v.avatar} />
          <h1 className={v.big}>Thanks, {me.name}</h1>
          <p className={v.hint}>We’ll reply by <b>{reply}</b>. Meanwhile, finish your shop. It stays hidden until we say yes.</p>
        </div>
        <div className={v.card}>
          <div className={v.cardHead}><span>Your shop</span><span className={v.hint}>{c.percent}%</span></div>
          <div className={v.meter}><i style={{ width: `${c.percent}%` }} /></div>
          <Row done={c.steps.shop} href="/studio/profile" icon="user" t="Photo, name, bio" d="So buyers know who made it" />
          <Row done={c.steps.video} href="/studio/post" icon="video" t="Your video" d="15–60 s of you at work · opens your shop" />
          <Row done={c.steps.morePieces} href="/studio/pieces/new" icon="plus" t="More pieces" d={`${c.pieces} now · shops with 6+ sell more`} />
          <Row done={c.steps.extras} href="/studio/profile" icon="gift" t="Gift wrap and free shipping" d="Optional extras" />
          <Row done={c.steps.payouts} href="/studio/payouts" icon="card" t="Connect payouts" d="Needed before your first sale" />
        </div>
      </main></>
    );
  }

  // approved: one step (payouts) and buyers can find you
  return (
    <><div className={v.bg} /><main className={v.page}>
      <h1 className={v.big}>You’re in, {me.name}!</h1>
      <div className={v.card}>
        <div className={v.cardHead}><span>Before you go live</span><span className={v.hint}>{c.done} of 4</span></div>
        <Row done={c.steps.shop} href="/studio/profile" icon="user" t="Your shop and 3 pieces" d="Photo, name, a few words, 3 pieces" />
        <Row done={c.steps.video} href="/studio/post" icon="video" t="Your video" d="Optional · 15–60 s of you at work" />
        <Row done={c.steps.payouts} href="/studio/payouts" icon="card" t="Connect payouts" d="So we can send you the money · 5 min" />
        <Row done={c.steps.morePieces} href="/studio/pieces/new" icon="plus" t="Add more pieces" d="Optional · if you like" />
        {c.canGoLive
          ? <button type="button" className={`cta ${v.cta}`} onClick={async () => { if (await goLive()) { toast('You’re live!'); router.push('/studio'); } }}>Go live</button>
          : <button type="button" className={v.goLive} disabled>Go live</button>}
        {c.canGoLive ? null : <span className={v.footNote}>{c.steps.payouts ? 'Go live unlocks when your shop has a photo, a few words and 3 pieces' : 'Go live unlocks after payouts'}</span>}
      </div>
    </main></>
  );
}
