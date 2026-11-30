'use client';
// Phone For you (FIXES P9, 13.2, 13.3, 13.4, 13.8, 13.9; docs/design/DISCOVER.md §1).
// Up/down = next piece (snap, one per swipe; makers mixed, see getForYou). Sideways = Product → "<Name>'s shop".
// Tap the right ⅔ of the photo = next photo of this piece, left ⅓ = previous. Tap the title = details page.
// Add to bag and Follow never move you.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ForYouPiece, Maker, Product } from '@/lib/types';
import { CATEGORY_LABEL, markHintsSeen, toggleFollow } from '@/lib/data';
import { formatEUR, formatEURExact, shipsLine } from '@/lib/format';
import { SaveButton, useAddToBag } from '@/components/u/Bits';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import s from './phone.module.css';

/** FIXES 13.9: the second tab is the maker's shop, named after the maker of the piece on screen. */
const shopName = (m: Maker) => `${m.name}’s shop`;
/** The index of the screen's own piece in the maker's pieces (FIXES 13.2). */
const pieceIndex = (it: ForYouPiece) => Math.max(0, it.products.findIndex((p) => p.id === it.pieceId));
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

export default function PhoneFeed({ items, inBag, firstVisit }: { items: ForYouPiece[]; inBag: Set<string>; firstVisit: boolean }) {
  const feed = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  const onScroll = () => { const f = feed.current; if (!f) return; const i = Math.round(f.scrollTop / f.clientHeight); if (i !== cur) setCur(i); };
  const toPiece = (i: number) => { const f = feed.current; if (f) f.scrollTo({ top: i * f.clientHeight, behavior: reduced() ? 'auto' : 'smooth' }); };
  // FIXES 12.2: For you tapped in the bottom nav while already on it = back to the first piece, on Product.
  useEffect(() => {
    const top = () => toPiece(0);
    window.addEventListener('u:discover-top', top);
    return () => window.removeEventListener('u:discover-top', top);
  }, []);
  // FIXES 13.3: no "Next" line. First visit only: 1.2s after opening the feed nudges up 48px and back, so the
  // edge of the next piece shows. The first two screens move together; a finger stops it at once.
  const nudge = useRef<Animation[]>([]);
  useEffect(() => {
    if (!firstVisit || reduced()) return;
    const t = window.setTimeout(() => {
      const secs = Array.from(feed.current?.children ?? []).slice(0, 2) as HTMLElement[];
      nudge.current = secs.map((el) => el.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-48px)', offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 900, easing: EASE }));
    }, 1200);
    return () => window.clearTimeout(t);
  }, [firstVisit]);
  const stop = () => { nudge.current.forEach((a) => a.cancel()); nudge.current = []; };
  return (
    <div className={s.feed} ref={feed} onScroll={onScroll} onPointerDown={stop} onTouchStart={stop}>
      {items.map((it, i) => (
        <section key={it.pieceId} className={s.mk} aria-label={`${it.products[pieceIndex(it)]?.title ?? ''} by ${it.maker.name}`}>
          {Math.abs(i - cur) <= 1
            ? <Piece item={it} inBag={inBag} active={i === cur} hints={firstVisit && i === 0} />
            : <Img small src={it.products[pieceIndex(it)]?.images[0]} alt="" className={s.ghost} />}
        </section>
      ))}
      <section className={`${s.mk} ${s.end}`}>
        <span className={`hand ${s.endTitle}`}>You’ve met everyone for now</span>
        <span className="m">New makers join every week.</span>
        <Link href="/explore" className="cta">Explore all pieces</Link>
        <button type="button" className="sec gs" onClick={() => toPiece(0)}>Back to the top</button>
      </section>
    </div>
  );
}

/** One tab row per screen (FIXES 10.1). The underline is moved by the panel scroll every frame (see Piece). */
function Tabs({ labels, on, go, line, tabRefs }: { labels: string[]; on: number; go: (i: number) => void; line: React.Ref<HTMLSpanElement>; tabRefs: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  return (
    <div className={s.tabs} role="tablist">
      {labels.map((t, i) => <button key={i} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" aria-selected={i === on} className={i === on ? s.tabOn : ''} onClick={() => go(i)}>{t}</button>)}
      <span ref={line} className={s.tabLine} aria-hidden="true" />
    </div>
  );
}

/** "Follow" as a word after the name (Matas, FIXES 13.3, p13-follow-inline.jpg). Becomes "Following" in cream 70%.
    Same data call as the Follow pill, so nothing else moves (10.5). */
function FollowWord({ m }: { m: Maker }) {
  const [on, setOn] = useState(!!m.isFollowing);
  useEffect(() => { setOn(!!m.isFollowing); }, [m.isFollowing]);
  return (
    <button type="button" className={`${s.fword} ${on ? s.fwordOn : ''}`} aria-pressed={on} aria-label={on ? `Following ${m.name}` : `Follow ${m.name}`}
      onClick={() => { setOn(!on); toggleFollow(m.id); }}>
      <span className={s.fwordL} aria-hidden={on}>Follow</span><span className={s.fwordL} aria-hidden={!on}>Following</span>
    </button>
  );
}

/** Maker row above the dots: avatar 36, name Rock Salt 16 · Follow, "City · Category" under. Tap avatar/name = the shop. */
function MakerRow({ m, onShop }: { m: Maker; onShop: () => void }) {
  return (
    <div className={s.who}>
      <button type="button" className={s.whoAv} onClick={onShop} aria-label={shopName(m)}><Img small src={m.portraitUrl} alt="" className={s.av36} /></button>
      <span className={s.whoText}>
        <span className={s.whoLine}>
          <button type="button" className={s.name16} onClick={onShop}><span className="hand">{m.name}</span></button>
          <span className={s.dot} aria-hidden="true">·</span>
          <FollowWord m={m} />
        </span>
        <span className={s.meta12}>{m.city} · {CATEGORY_LABEL[m.categories[0]]}</span>
      </span>
    </div>
  );
}

function Piece({ item, inBag, active, hints }: { item: ForYouPiece; inBag: Set<string>; active: boolean; hints: boolean }) {
  const router = useRouter();
  const add = useAddToBag();
  const lay = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState(0);
  const [details, setDetails] = useState(false);
  const m = item.maker;
  const p = item.products[pieceIndex(item)];
  // FIXES 13.8: the photos of THIS piece (the tall hero first, made for the screen). Dots + tap left/right.
  const photos = p.hero?.tall ? [p.hero.tall, ...p.images.slice(1)] : p.images;
  const n = photos.length;
  const [pic, setPic] = useState(0);
  const [peek, setPeek] = useState(false);
  const shown = peek && n > 1 ? 1 : pic;
  const [loaded, setLoaded] = useState(1);   // photos are mounted once needed (current + the next one), then stay
  useEffect(() => { if (active) setLoaded((x) => Math.max(x, Math.min(n, shown + 2))); }, [active, shown, n]);
  const added = inBag.has(p.id);
  const go = (i: number) => { const l = lay.current; if (l) l.scrollTo({ left: i * l.clientWidth, behavior: reduced() ? 'auto' : 'smooth' }); };
  const labels = ['Product', shopName(m)];
  // FIXES 10.1: the tabs are one fixed layer (they never move); on every scroll frame only the underline glides.
  // FIXES 11.2 / 12.1: the scroll itself is native snap only, nothing touches the panels or their photos while you swipe.
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const line = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const bounceAnim = useRef<Animation | undefined>(undefined);
  const paint = () => {
    const l = lay.current; if (!l) return;
    const w = l.clientWidth || 1; const f = Math.max(0, Math.min(1, l.scrollLeft / w));
    const a = tabRefs.current[0], b = tabRefs.current[1];
    if (a && b && line.current) {
      const x = a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f, lw = a.offsetWidth + (b.offsetWidth - a.offsetWidth) * f;
      line.current.style.transform = `translateX(${x}px)`; line.current.style.width = `${lw}px`;
    }
  };
  const onLay = () => {
    cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(paint);
    const l = lay.current; if (!l) return; const i = Math.round(l.scrollLeft / l.clientWidth); if (i !== panel) setPanel(i);
  };
  useEffect(() => { paint(); const r = () => paint(); window.addEventListener('resize', r); return () => window.removeEventListener('resize', r); });

  // FIXES 12.2: back to the top also puts this screen back on Product (instant: it is moving out of view anyway)
  useEffect(() => {
    const top = () => { const l = lay.current; if (l && l.scrollLeft) l.scrollTo({ left: 0, behavior: 'auto' }); };
    window.addEventListener('u:discover-top', top);
    return () => window.removeEventListener('u:discover-top', top);
  }, []);

  // First visit only, after the feed nudge (1.2s): the second photo peeks for 0.6s (13.8), then the panels
  // bounce left so the shop peeks out (DISCOVER 1.3). No hint text. A finger stops both at once.
  const timers = useRef<number[]>([]);
  const stopHints = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; setPeek(false); bounceAnim.current?.cancel(); };
  useEffect(() => {
    if (!hints || reduced()) return;
    const at = (ms: number, f: () => void) => timers.current.push(window.setTimeout(f, ms));
    if (n > 1) { at(2400, () => setPeek(true)); at(3000, () => setPeek(false)); }
    at(3700, () => { bounceAnim.current = lay.current?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-64px)', offset: 0.3 }, { transform: 'translateX(0)', offset: 0.55 }, { transform: 'translateX(-18px)', offset: 0.75 }, { transform: 'translateX(0)' }], { duration: 1600, easing: EASE }); markHintsSeen(); });
    return () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hints]);

  // Taps on the photo: right ⅔ = next, left ⅓ = previous, no loop. A swipe never fires a click, so taps and swipes never mix.
  const tap = (e: React.MouseEvent<HTMLDivElement>) => {
    if (n < 2) return;
    const r = e.currentTarget.getBoundingClientRect();
    const right = e.clientX - r.left > r.width / 3;
    setPic((k) => right ? Math.min(n - 1, k + 1) : Math.max(0, k - 1));
  };

  const action = () => {
    if (p.sold || p.sizes) return router.push(`/p/${p.id}`);
    if (!added) add(p);
  };
  const label = p.sold ? 'Sold · see similar' : p.heldByOther ? 'In someone’s bag' : added ? 'In your bag' : p.sizes ? 'Choose size' : 'Add to bag';

  return (
    <>
      <div className={s.lay} ref={lay} onScroll={onLay} onPointerDown={stopHints} onTouchStart={stopHints}>
        {/* 1 · Product */}
        <div className={s.pan}>
          {/* FIXES 11.1: full-screen photo, its centre at the centre of the safe zone. 13.8: 200ms cross-fade between photos. */}
          {photos.slice(0, loaded).map((u, i) => (
            <Img key={u + i} src={u} eager={active && i === 0} alt={i === shown ? `${p.title} by ${m.name}, photo ${i + 1} of ${n}` : ''} className={`${s.hero} ${s.pic} ${i === shown ? s.picOn : ''}`} />
          ))}
          <div className={s.tapLayer} onClick={tap} aria-hidden="true" />
          <div className={s.shadeTop} /><div className={s.shadeBottom} />
          {/* FIXES 13.3: no sticker on For you for now (Matas 2026-11-27). The sticker code and data stay. */}
          <MakerRow m={m} onShop={() => go(1)} />
          {n > 1 ? (
            <div className={s.dots} role="img" aria-label={`Photo ${shown + 1} of ${n}`}>
              {photos.map((_, i) => <span key={i} className={i === shown ? s.dotOn : ''} />)}
            </div>
          ) : null}
          <div className={`g ${s.bar}`}>
            <button type="button" className={s.barText} onClick={() => setDetails(true)} aria-label={`${p.title}, ${formatEUR(p.priceCents)}. Details`}>
              <span className={`ptitle ${s.barTitle}`}>{p.title}</span>
              <span className={s.barSub}><b>{formatEUR(p.priceCents)}</b> · Details ›</span>
            </button>
            <button type="button" className={`cta ${s.add}`} onClick={action} disabled={!!p.heldByOther && !p.sold && !added}>
              <span key={label} className="u-fade-in row gap-4">{label}{added ? <Icon name="check" size={16} /> : null}</span>
            </button>
          </div>
        </div>

        {/* 2 · <Name>'s shop (13.4). Her video on top comes with 13.6; until then the page starts with her row. */}
        <div className={`${s.pan} ${s.panDark}`}>
          {panel === 1 || active ? <Shop m={m} products={item.products} /> : null}
          <div className={s.shopShade} />
        </div>
      </div>
      {/* one fixed layer per screen: the tabs never move during a sideways swipe */}
      <div className={s.top}>
        <Tabs labels={labels} on={panel} go={go} line={line} tabRefs={tabRefs} />
      </div>
      {/* in <body>, above the bottom nav (the feed is its own stacking layer) */}
      {details ? createPortal(<Details p={p} m={m} added={added} label={label} action={action} onClose={() => setDetails(false)} />, document.body) : null}
    </>
  );
}

/** The maker's shop (FIXES 13.4 / 13.6 row and works grid). Video, captions and the story ring follow in 13.6 / 13.7. */
function Shop({ m, products }: { m: Maker; products: Product[] }) {
  const [on, setOn] = useState(!!m.isFollowing);
  useEffect(() => { setOn(!!m.isFollowing); }, [m.isFollowing]);
  return (
    <div className={s.prof} data-own-scroll>
      <div className={s.profTop} />
      <div className={s.shopRow}>
        <Img small src={m.portraitUrl} alt="" className={s.av56} />
        <span className="grow minw0">
          <span className={`hand ${s.name22}`}>{m.name}</span>
          <span className={s.meta12}>{m.city} · {CATEGORY_LABEL[m.categories[0]]}</span>
          <span className={s.rating}>{m.rating ? <><span className={s.nowrap}><Icon name="star" size={12} filled /> {m.rating.avg.toFixed(1)}</span> · {m.rating.count} {m.rating.count === 1 ? 'review' : 'reviews'}</> : 'New on Uplift'}</span>
        </span>
        <Link href={`/messages/${m.slug}`} className={`gs ${s.msg}`} aria-label={`Message ${m.name}`}><Icon name="message" size={18} /></Link>
        <button type="button" className={`cta u-follow ${s.shopFollow}`} aria-pressed={on} aria-label={on ? `Following ${m.name}` : `Follow ${m.name}`} onClick={() => { setOn(!on); toggleFollow(m.id); }}>
          <span className="u-follow-l" aria-hidden={on}>Follow</span><span className="u-follow-l" aria-hidden={!on}>Following</span>
        </button>
      </div>
      {m.tagline ? <p className={s.tagline}>{m.tagline}</p> : null}
      <div className={s.works}>
        {products.map((x) => (
          <Link key={x.id} href={`/p/${x.id}`} className={s.work}>
            <Img small src={x.images[0]} alt="" />
            <span className={s.workText}><span className="minw0 ellipsis">{x.title}</span><b>{formatEUR(x.priceCents)}</b></span>
          </Link>
        ))}
      </div>
    </div>
  );
}

/** Piece details: full-height page that slides up. ✕, Back / edge-swipe and swipe-down close it and return
    to exactly the same piece and photo (nothing under it changes). */
function Details({ p, m, added, label, action, onClose }: { p: Product; m: Maker; added: boolean; label: string; action: () => void; onClose: () => void }) {
  const page = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const closing = useRef(false);
  const close = () => { if (closing.current) return; closing.current = true; setOn(false); window.setTimeout(onClose, reduced() ? 0 : 300); };
  useEffect(() => {
    requestAnimationFrame(() => setOn(true));
    window.history.pushState({ uDetails: true }, '');
    const pop = () => close();
    window.addEventListener('popstate', pop);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') window.history.back(); };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('keydown', k); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // swipe down from the top of the page closes it
  const start = useRef<number | null>(null);
  const facts: [string, string][] = [
    ['Materials', p.materials.join(', ') || '–'],
    [p.sizes?.label ?? 'Size', p.sizes ? p.sizes.options.join(', ') : p.subtitle ?? 'One size'],
    ['Ships', `${shipsLine(p).replace(/^Ships /, '')} · ${formatEURExact(490)}`],
    ['Returns', '14 days, free'],
  ];
  return (
    <div ref={page} role="dialog" aria-modal="true" aria-label={p.title} className={`${s.page} ${on ? s.pageOn : ''}`}
      onTouchStart={(e) => { start.current = page.current && page.current.scrollTop <= 0 ? e.touches[0].clientY : null; }}
      onTouchEnd={(e) => { if (start.current != null && e.changedTouches[0].clientY - start.current > 90) window.history.back(); start.current = null; }}>
      <div className={s.detPhoto}>
        <Img src={p.images[0]} alt={p.title} />
        <button type="button" className={`ic gs ${s.detClose}`} aria-label="Close details" onClick={() => window.history.back()}><Icon name="close" /></button>
      </div>
      <div className={s.detBody}>
        <div className={s.detTitle}><span className={`ptitle ${s.detName}`}>{p.title}</span><span className={s.detPrice}>{formatEUR(p.priceCents)}</span></div>
        <span className={`m ${s.detMeta}`}>{[p.materials.join(', '), p.sold ? 'Sold' : shipsLine(p)].filter(Boolean).join(' · ')}</span>
        <div className={s.detActs}>
          <button type="button" className="cta" onClick={action}><span className="row gap-4">{label}{added ? <Icon name="check" size={16} /> : null}</span></button>
          <SaveButton p={p} className={`ic gs ${s.detSave}`} />
        </div>
        <div className={s.facts}>{facts.map(([k, v]) => <div key={k} className={s.fact}><span className="m">{k}</span><span>{v}</span></div>)}</div>
        <Link href={`/m/${m.slug}`} className={s.madeBy}><Img small src={m.portraitUrl} alt="" className={s.av32} /><span className="m t-small">Made by <span className="hand">{m.name}</span> · {m.city} · {CATEGORY_LABEL[m.categories[0]]}</span></Link>
      </div>
    </div>
  );
}
