'use client';
import Link from 'next/link';
import { getMyMaker, getStats, getStudioOrders, getStudioRequests, getStudioThreads } from '@/lib/data';
import { dayName, formatEUR } from '@/lib/format';
import { useData } from '@/lib/useData';
import Loading from '@/components/u/Loading';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import Welcome from './welcome/Checklist';
import v from '@/components/u/v2.module.css';
import h from './home.module.css';

const DAY = 864e5;
const sign = (n: number, unit = '') => (n > 0 ? `+${n}${unit}` : n < 0 ? `${n}${unit}` : `±0${unit}`);

/** Studio v2 · 08 Home (Matas 2026-12-08), like Shopify's: what needs you now, the last 7 days, what's next. */
export default function StudioHome() {
  const [me] = useData(getMyMaker);
  const [orders] = useData(getStudioOrders);
  const [stats] = useData(getStats);
  const [reqs] = useData(getStudioRequests);
  const [threads] = useData(getStudioThreads);
  if (!me || !orders || !stats) return <Loading />;
  if (me.status !== 'live') return <Welcome />;

  const now = Date.now();
  const toPack = orders.filter((o) => o.status === 'paid');
  const toShip = orders.filter((o) => o.status === 'packing');
  const newReqs = (reqs ?? []).filter((r) => r.status === 'sent');
  const waiting = (threads ?? []).filter((t) => t.waiting);
  const sold = orders.filter((o) => o.status !== 'refunded');
  const inDays = (from: number, to: number) => sold.filter((o) => { const t = now - new Date(o.createdAt).getTime(); return t >= from * DAY && t < to * DAY; });
  const week = inDays(0, 7), prev = inDays(7, 14);
  const cents = (os: typeof sold) => os.reduce((a, o) => a + o.itemsCents + o.giftWrapCents, 0);
  const salesPct = cents(prev) ? Math.round(((cents(week) - cents(prev)) / cents(prev)) * 100) : 0;
  // one bar per day, today last
  const days = Array.from({ length: 7 }, (_, i) => cents(inDays(6 - i, 7 - i)));
  const max = Math.max(...days, 1);
  const today = new Date().toDateString();
  const next = [
    ...toPack.map((o) => ({
      key: o.id, href: `/studio/orders/${o.id}`, img: o.lines[0].product.images[0],
      t: `Pack ${o.lines[0].product.title}`, d: [o.buyer.name, o.gift?.wrap ? 'gift wrap' : '', `ship by ${dayName(o.shipBy).slice(0, 3)}`].filter(Boolean).join(' · '),
      chip: new Date(o.shipBy).toDateString() === today ? 'Today' : undefined,
    })),
    ...newReqs.map((r) => ({ key: r.id, href: '/studio/messages', img: r.photos[0], t: `${r.buyerName} asked for ${r.kind.toLowerCase()}`, d: 'Custom request', chip: undefined, dot: true })),
    ...waiting.map((t) => ({ key: t.buyer, href: '/studio/messages', img: undefined, t: `${t.name} wrote to you`, d: `“${t.last.text.length > 56 ? t.last.text.slice(0, 56).replace(/\s+\S*$/, '') + '…' : t.last.text}”`, chip: undefined, dot: true })),
  ];

  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <div className={h.head}>
          <span className="flex col"><span className="m">{new Date().toLocaleDateString('en-GB', { weekday: 'long' })}</span><h1 className={v.big}>Hi, {me.name}</h1></span>
          <Link href="/studio/shop" aria-label="Your shop"><Img small src={me.portraitUrl} alt="" className={h.face} /></Link>
        </div>

        <div className={h.counts}>
          <Link href="/studio/orders?f=pack" className={h.count}><b>{toPack.length}</b><span>To pack</span></Link>
          <Link href="/studio/orders?f=ship" className={h.count}><b>{toShip.length}</b><span>To ship</span></Link>
          <Link href="/studio/messages" className={h.count}><b>{newReqs.length + waiting.length}</b><span>To reply</span></Link>
        </div>

        <section className={v.card} aria-label="Last 7 days">
          <div className={v.cardHead}><span>Last 7 days</span></div>
          <div className={h.nums}>
            <span><b>{formatEUR(cents(week))}</b><span className="m">Sales</span><i className={salesPct < 0 ? h.down : h.up}>{sign(salesPct, '%')}</i></span>
            <span><b>{week.length}</b><span className="m">Orders</span><i className={week.length < prev.length ? h.down : h.up}>{sign(week.length - prev.length)}</i></span>
            <span><b>{stats.views.toLocaleString('lt-LT')}</b><span className="m">Views</span><i className={stats.viewsChangePct < 0 ? h.down : h.up}>{sign(stats.viewsChangePct, '%')}</i></span>
            <span><b>{stats.saves}</b><span className="m">Saves</span><i className={stats.savesChange < 0 ? h.down : h.up}>{sign(stats.savesChange)}</i></span>
          </div>
          <div className={h.bars} aria-hidden="true">{days.map((c, i) => <span key={i} style={{ height: `${Math.max(14, (c / max) * 100)}%` }} />)}</div>
        </section>

        <section className={h.next} aria-label="Next up">
          <h2>Next up</h2>
          {next.length ? (
            <div className={v.card}>
              {next.map((x) => (
                <Link key={x.key} href={x.href} className={h.row}>
                  {x.img ? <Img small src={x.img} alt="" className={h.thumb} /> : <span className={h.thumb}><Icon name="message" size={20} /></span>}
                  <span className="grow flex col minw0"><span className={h.rowT}>{x.t}</span><span className="m">{x.d}</span></span>
                  {x.chip ? <span className={h.chip}>{x.chip}</span> : 'dot' in x && x.dot ? <span className={h.dot} aria-label="New" /> : null}
                </Link>
              ))}
            </div>
          ) : <p className="m">Nothing waiting. A good day to add a piece or share a video.</p>}
        </section>
      </main>
    </>
  );
}
