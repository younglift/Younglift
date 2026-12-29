'use client';
// Phone For you (FIXES P13 + P14, docs/design/DISCOVER.md §1, reference docs/design/screens/png/p14-graphite.jpg).
// Up/down = next piece (snap, one per swipe; makers mixed, see getForYou).
// Sideways (FIXES 14.1) = through this piece's photos (cross-fade, the squares follow), and after the last photo on to
// "<Name>'s shop" (native snap). Tapping the big photo does nothing; the squares under the maker row pick a photo.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ForYouPiece, Maker, Product } from '@/lib/types';
import { CATEGORY_LABEL, markHintsSeen, toggleFollow } from '@/lib/data';
import { washSrc } from '@/lib/img';
import { formatEUR, formatEURExact, shipsLine } from '@/lib/format';
import { FollowButton, SaveButton, useAddToBag } from '@/components/u/Bits';
import { useGate } from '@/lib/auth/gate';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import { StoryAvatar, StoryFull, StoryMedia, StoryProgress, noAutoplay, storyLines, useStoryTime } from '@/components/u/Story';
import s from './phone.module.css';

/** FIXES 15.1: screens far from view show the photo's pre-blurred 64px copy (no CSS blur; uploads keep the CSS blur). */
function Ghost({ src }: { src?: string }) {
  if (!src) return null;
  const w = washSrc(src);
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={w} alt="" loading="lazy" decoding="async" className={`${s.ghost} ${w === src ? s.ghostBlur : ''}`} />;
}

/** The index of the screen's own piece in the maker's pieces (FIXES 13.2). */
const pieceIndex = (it: ForYouPiece) => Math.max(0, it.products.findIndex((p) => p.id === it.pieceId));
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** FIXES 13.9: the second tab is the maker's shop, named after the maker of the piece on screen. */
export const shopName = (m: Maker) => `${m.name}’s shop`;
// The shop peeks by 22px, so its stop is the scroller's max, not one full screen width.
const shopLeft = (l: HTMLDivElement) => Math.max(1, l.scrollWidth - l.clientWidth);
/** Photos of one piece: the tall hero made for the screen first (FIXES 11.1), then the other photos. */
const photosOf = (p: Product) => [p.hero?.tall ?? p.images[0], ...p.images.slice(1)];

export default function PhoneFeed({ items, inBag, firstVisit }: { items: ForYouPiece[]; inBag: Set<string>; firstVisit: boolean }) {
  const feed = useRef<HTMLDivElement>(null);
  const [cur, setCur] = useState(0);
  // FIXES 15.1: the screen on view is only updated once the swipe has settled, so nothing mounts (next screens, the
  // shop, its video) while the finger is moving. Screens from one above to two below are mounted, so the next one is
  // always ready before you swipe to it.
  const settle = useRef(0);
  const onScroll = () => {
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => { const f = feed.current; if (!f) return; setCur(Math.round(f.scrollTop / f.clientHeight)); }, 80);
  };
  useEffect(() => () => window.clearTimeout(settle.current), []);
  const toPiece = (i: number) => { const f = feed.current; if (f) f.scrollTo({ top: i * f.clientHeight, behavior: reduced() ? 'auto' : 'smooth' }); };
  // FIXES 12.2: For you tapped in the bottom nav while already on it = back to the first piece, on Product.
  useEffect(() => {
    const top = () => toPiece(0);
    window.addEventListener('u:discover-top', top);
    return () => window.removeEventListener('u:discover-top', top);
  }, []);
  // FIXES 13.3: first visit only, 1.2s after opening, the feed nudges up 48px and back (the edge of the next piece shows).
  const [interacted, setInteracted] = useState(false);
  const nudge = useRef<Animation | undefined>(undefined);
  useEffect(() => {
    if (!firstVisit) return;
    if (interacted || reduced()) { markHintsSeen(); return; }
    const t = window.setTimeout(() => {
      nudge.current = feed.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-48px)', offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
      markHintsSeen();
    }, 1200);
    return () => window.clearTimeout(t);
  }, [firstVisit, interacted]);
  const stopHints = () => {
    nudge.current?.cancel();
    if (firstVisit && !interacted) setInteracted(true);
  };
  return (
    <div className={s.feed} ref={feed} onScroll={onScroll} onPointerDownCapture={stopHints} onWheelCapture={stopHints} onKeyDownCapture={stopHints}>
      {items.map((it, i) => (
        <section key={it.pieceId} className={s.mk} aria-label={`${it.products[pieceIndex(it)]?.title ?? ''} by ${it.maker.name}`} data-maker={it.maker.name}>
          {i - cur >= -1 && i - cur <= 2
            ? <Screen item={it} inBag={inBag} active={i === cur} peek={firstVisit && !interacted && i === 0} />
            : <Ghost src={it.products[pieceIndex(it)]?.images[0]} />}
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

/** One tab row per screen. The underline is moved by the panel scroll every frame (FIXES 10.1). */
function Tabs({ labels, on, go, line, tabRefs }: { labels: string[]; on: number; go: (i: number) => void; line: React.Ref<HTMLSpanElement>; tabRefs: React.MutableRefObject<(HTMLButtonElement | null)[]> }) {
  return (
    <div className={s.tabs} role="tablist">
      {labels.map((t, i) => <button key={i} ref={(el) => { tabRefs.current[i] = el; }} type="button" role="tab" aria-selected={i === on} className={i === on ? s.tabOn : ''} onClick={() => go(i)}>{t}</button>)}
      <span ref={line} className={s.tabLine} aria-hidden="true" />
    </div>
  );
}

/** "Follow" as a word after the maker's name (FIXES 13.3, Matas 2026-11-27 16:02). Tap = follow; "Following" in cream 70%. */
function FollowWord({ m }: { m: Maker }) {
  const [on, setOn] = useState(!!m.isFollowing);
  const gate = useGate();
  useEffect(() => { setOn(!!m.isFollowing); }, [m.isFollowing]);
  return (
    <button type="button" className={`${s.fw} ${on ? s.fwOn : ''}`} aria-pressed={on} aria-label={on ? `Following ${m.name}` : `Follow ${m.name}`}
      onClick={() => gate({ kind: 'follow', id: m.id, title: m.name }, () => { setOn(!on); toggleFollow(m.id); }, m.name)}>{on ? 'Following' : 'Follow'}</button>
  );
}

function Screen({ item, inBag, active, peek }: { item: ForYouPiece; inBag: Set<string>; active: boolean; peek: boolean }) {
  const router = useRouter();
  const add = useAddToBag();
  const lay = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState(0);
  const [pid, setPid] = useState(item.pieceId);
  const [pic, setPic] = useState(0);
  const [details, setDetails] = useState(false);
  const m = item.maker;
  const p = item.products.find((x) => x.id === pid) ?? item.products[pieceIndex(item)];
  const photos = photosOf(p);
  const last = photos.length - 1;
  const k = Math.min(pic, last);
  const onLast = k === last;
  const [all, setAll] = useState<number | null>(null);
  const added = inBag.has(p.id);
  const go = (i: number) => {
    const l = lay.current; if (!l) return;
    if (i === 1) setPic(last);  // FIXES 14.1: swiping back from the shop returns to the last photo
    l.scrollTo({ left: i ? shopLeft(l) : 0, behavior: reduced() ? 'auto' : 'smooth' });
  };
  // FIXES 10.1 / 11.2 / 12.1: native snap only; while you swipe only the tab underline moves (one rAF), nothing else.
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const line = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const paint = useCallback(() => {
    const l = lay.current; if (!l) return;
    const f = Math.max(0, Math.min(1, l.scrollLeft / shopLeft(l)));
    const a = tabRefs.current[0], b = tabRefs.current[1];
    if (a && b && line.current) {
      line.current.style.transform = `translateX(${a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f}px)`;
      line.current.style.width = `${a.offsetWidth + (b.offsetWidth - a.offsetWidth) * f}px`;
    }
  }, []);
  const onLay = () => {
    cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(paint);
    const l = lay.current; if (!l) return; const i = Math.round(l.scrollLeft / shopLeft(l));
    if (i !== panel) { setPanel(i); if (i === 1) setPic(last); }
  };
  // FIXES 15.2: the underline is measured on mount, on resize and when the tab names change, not on every render.
  useEffect(() => {
    paint();
    window.addEventListener('resize', paint);
    return () => { cancelAnimationFrame(frame.current); window.removeEventListener('resize', paint); };
  }, [m.name, paint]);
  // FIXES 15.1: the shop (and its video) mounts 500ms after the screen settles, not in the middle of the swipe.
  const [shopReady, setShopReady] = useState(false);
  useEffect(() => {
    if (!active) return;
    const t = window.setTimeout(() => setShopReady(true), 500);
    return () => window.clearTimeout(t);
  }, [active]);
  // FIXES 12.2: back to the top also puts this screen back on Product (instant: it is moving out of view anyway)
  useEffect(() => {
    const top = () => { const l = lay.current; if (l && l.scrollLeft) l.scrollTo({ left: 0, behavior: 'auto' }); };
    window.addEventListener('u:discover-top', top);
    return () => window.removeEventListener('u:discover-top', top);
  }, []);
  // FIXES 13.8: first visit only, the second photo peeks for 0.6s on the first piece, then goes back (no text)
  useEffect(() => {
    if (!peek || reduced() || photos.length < 2) return;
    const a = window.setTimeout(() => setPic(1), 2400);
    const b = window.setTimeout(() => setPic(0), 3000);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peek]);

  /** FIXES 14.1: a sideways swipe on the piece changes its photo. Before the last photo the panel can't scroll
      sideways (touch-action: pan-y), so the swipe is read here; on the last photo a left swipe is the native snap to
      the shop and only a right swipe (back a photo) is read here. Up/down stays the feed's. */
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => { const t = e.touches[0]; touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; };
  const onTouchEnd = (e: React.TouchEvent) => {
    const a = touch.current; touch.current = null; if (!a) return;
    const t = e.changedTouches[0]; const dx = t.clientX - a.x, dy = t.clientY - a.y;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx < 0 && k < last) setPic(k + 1);
    else if (dx > 0 && k > 0 && (lay.current?.scrollLeft ?? 0) < 4) setPic(k - 1);
  };
  const action = () => {
    if (p.sold || p.sizes) return router.push(`/p/${p.id}`);
    if (added) return router.push('/bag');   // once it's in, the button opens the bag (design pick 8)
    add(p);
  };
  const label = p.sold ? 'Sold · see similar' : p.heldByOther ? 'In someone’s bag' : added ? 'View bag' : p.sizes ? 'Choose size' : 'Add to bag';

  return (
    <>
      <div className={s.lay} ref={lay} onScroll={onLay}>
        {/* 1 · Product: the photo full screen (FIXES 11.1), no sticker (FIXES 13.3). On the last photo the photo and its
            shades end 22px early, so the shop under it peeks at the right edge (FIXES 14.1). */}
        <div className={`${s.pan} ${s.panProduct} ${panel === 0 ? s.panUp : ''} ${onLast ? '' : s.panPhotos}`} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
          <div className={`${s.photos} ${onLast ? s.photosPeek : ''}`} aria-hidden="true">
            {photos.map((u, i) => (
              <Img key={p.id + i} src={u} eager={active && i === 0} alt="" className={`${s.hero} ${i === k ? s.heroOn : ''}`} />
            ))}
            <div className={s.shadeTop} /><div className={s.shadeBottom} />
          </div>
          <span className="sr-only">{`${p.title} by ${m.name}, photo ${k + 1} of ${photos.length}`}</span>
          {onLast ? <div className={s.peekCover} aria-hidden="true" /> : null}
          <div className={s.who}>
            <StoryAvatar m={m} size={44} onNoVideo={() => go(1)} />
            <div className="grow minw0">
              <span className={s.whoLine}>
                <button type="button" className={`hand ${s.name16}`} onClick={() => go(1)} aria-label={shopName(m)}>{m.name}</button>
                <span className={s.sep} aria-hidden="true">·</span>
                <FollowWord m={m} />
              </span>
              <span className={s.meta12}>{m.city} · {CATEGORY_LABEL[m.categories[0]]}</span>
            </div>
          </div>
          {photos.length > 1 ? <Squares p={p} n={photos.length} k={k} pick={setPic} openAll={() => setAll(3)} /> : null}
          <div className={`g ${s.bar}`}>
            <button type="button" className={s.barText} onClick={() => setDetails(true)} aria-label={`${p.title}, ${formatEUR(p.priceCents)}. Details`}>
              <span key={`t${p.id}`} className={`ptitle ${s.barTitle} ${s.swap}`}>{p.title}</span>
              <span className={s.barSub}><b>{formatEUR(p.priceCents)}</b> · Details ›</span>
            </button>
            <button type="button" className={`cta ${s.add}`} onClick={action} disabled={!!p.heldByOther && !p.sold && !added}>
              <span key={label} className="u-fade-in row gap-4">{label}{added ? <Icon name="check" size={16} /> : null}</span>
            </button>
          </div>
        </div>

        {/* 2 · the maker's shop (FIXES 13.6 / 13.9) */}
        <div className={`${s.pan} ${s.panDark} ${s.panShop}`}>
          {panel === 1 || (active && (shopReady || onLast)) ? <Shop item={item} active={active && panel === 1} onPick={(id) => { setPid(id); setPic(0); go(0); }} /> : null}
        </div>
      </div>
      {/* one fixed layer per screen: the tabs never move during a sideways swipe */}
      <div className={s.top}>
        <Tabs labels={['Product', shopName(m)]} on={panel} go={go} line={line} tabRefs={tabRefs} />
      </div>
      {all != null ? createPortal(<AllPhotos p={p} photos={photos} start={all} onClose={(i) => { setPic(i); setAll(null); }} />, document.body) : null}
      {details ? createPortal(<Details p={p} m={m} added={added} label={label} action={action} onClose={() => setDetails(false)} />, document.body) : null}
    </>
  );
}

/** FIXES 14.1: squares of this piece's photos under the maker row. 48×48, radius 10, gap 6; selected = 2px butter ring,
    others 85%. More than 4 photos: 3 squares and a darkened 4th with "+N" that opens all photos full screen. */
function Squares({ p, n, k, pick, openAll }: { p: Product; n: number; k: number; pick: (i: number) => void; openAll: () => void }) {
  const more = n > 4;
  const shown = more ? 3 : n;
  return (
    <div className={s.squares}>
      {Array.from({ length: shown }, (_, i) => (
        <button key={i} type="button" className={`${s.sq} ${i === k ? s.sqOn : ''}`} aria-label={`Photo ${i + 1} of ${n}`} aria-pressed={i === k} onClick={() => pick(i)}>
          <Img small src={p.images[i]} alt="" />
        </button>
      ))}
      {more ? (
        <button type="button" className={`${s.sq} ${s.sqMore} ${k >= 3 ? s.sqOn : ''}`} aria-label={`All ${n} photos`} onClick={openAll}>
          <Img small src={p.images[3]} alt="" /><span className={s.sqN}>+{n - 3}</span>
        </button>
      ) : null}
    </div>
  );
}

/** All photos of a piece full screen (the "+N" square, FIXES 14.1). Sideways snap, one photo per swipe.
    ✕, Back and Esc close it on the photo you were looking at. */
function AllPhotos({ p, photos, start, onClose }: { p: Product; photos: string[]; start: number; onClose: (i: number) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(start);
  const [on, setOn] = useState(false);
  const at = useRef(start);
  useEffect(() => {
    const r = row.current; if (r) r.scrollLeft = start * r.clientWidth;
    requestAnimationFrame(() => setOn(true));
    window.history.pushState({ uPhotos: true }, '');
    const pop = () => onClose(at.current);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') window.history.back(); };
    window.addEventListener('popstate', pop); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('keydown', key); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div role="dialog" aria-modal="true" aria-label={`${p.title}, all photos`} className={`${s.all} ${on ? s.allOn : ''}`}>
      <div ref={row} className={s.allRow} onScroll={(e) => { const r = e.currentTarget; const n = Math.round(r.scrollLeft / r.clientWidth); at.current = n; if (n !== i) setI(n); }}>
        {p.images.map((u, n) => <div key={n} className={s.allPic}><Img src={u} alt={`${p.title}, photo ${n + 1} of ${photos.length}`} eager={n === start} /></div>)}
      </div>
      <button type="button" className={`ic ${s.allClose}`} aria-label="Close photos" onClick={() => window.history.back()}><Icon name="close" /></button>
      <span className={`num ${s.allCount}`}>{i + 1} / {photos.length}</span>
    </div>
  );
}

/** "<Name>'s shop" (FIXES 13.6): her video on top, playing muted with her words as captions; tap = full screen with
    sound, growing out of its own spot. Then avatar, name, rating, Message, Follow, one line, her works. */
function Shop({ item, active, onPick }: { item: ForYouPiece; active: boolean; onPick: (id: string) => void }) {
  const m = item.maker;
  const v = m.video;
  const vid = useRef<HTMLDivElement>(null);
  const [auto] = useState(() => !noAutoplay());
  const [manual, setManual] = useState(false);
  const [full, setFull] = useState<number | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [kind, setKind] = useState<string | null>(null);
  const sec = v?.seconds ?? 20;
  const running = !!v && active && (auto || manual) && full == null;
  const { t, get, seek } = useStoryTime(sec, running);
  const lines = useMemo(() => storyLines(v?.caption ?? ''), [v?.caption]);
  const li = Math.min(lines.length - 1, Math.floor(t / (sec / Math.max(1, lines.length))));
  const cap = lines.length ? `${li > 0 ? '…' : ''}${lines[li].replace(/[,;]$/, '')}${li < lines.length - 1 ? '…' : ''}` : '';
  const open = () => { if (v) setFull(get()); };
  const kinds = useMemo(() => Array.from(new Set(item.products.map((x) => x.kind).filter(Boolean))) as string[], [item.products]);
  const works = item.products.filter((x) => !kind || x.kind === kind);
  return (
    <>
      <div className={s.shop} data-own-scroll onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 340)}>
        <div ref={vid} className={s.vid} onClick={open}>
          {v ? <StoryMedia m={m} playing={running} muted at={0} eager={active} /> : <Img src={m.coverUrl} eager={active} alt={`${m.name}’s studio`} className={s.fill} />}
          <div className={s.vidShade} /><div className={s.vidFade} />
          {v ? (
            <>
              {v.hasCaptions ? <p key={li} className={`${s.cap} ${s.swap}`}>“{cap}”</p> : null}
              <StoryProgress seconds={sec} at={get()} running={running} className={s.vidProg} />
              <button type="button" className={s.soundPill} onClick={(e) => { e.stopPropagation(); open(); }}><Icon name="sound-off" size={16} /><span>Tap for sound</span></button>
              {!auto && !manual ? <button type="button" className={s.play} aria-label={`Play ${m.name}’s story`} onClick={(e) => { e.stopPropagation(); setManual(true); }}><Icon name="play" size={28} /></button> : null}
            </>
          ) : null}
        </div>
        <div className={s.shopBody}>
          <div className={s.shopWho}>
            <StoryAvatar m={m} size={64} />
            <div className="grow minw0">
              <span className={`hand ${s.name22}`}>{m.name}</span>
              <span className={s.meta12}>{m.city} · {CATEGORY_LABEL[m.categories[0]]}</span>
              <span className={s.rate}>{m.rating ? <><Icon name="star" size={12} filled /> {m.rating.avg.toFixed(1)} · {m.rating.count} {m.rating.count === 1 ? 'review' : 'reviews'}</> : m.isDemo ? 'Example shop' : 'No reviews yet'}</span>
            </div>
            <Link href={`/messages/${m.slug}`} className={`ic gs ${s.msg}`} aria-label={`Message ${m.name}`}><Icon name="message" size={18} /></Link>
            <FollowButton m={m} className={`cta ${s.followCta}`} />
          </div>
          {m.tagline ? <p className={s.tagline}>{m.tagline}</p> : null}
          {item.products.length > 8 && kinds.length > 1 ? (
            <div className={s.chips}>
              <button type="button" className="chip" aria-pressed={!kind} onClick={() => setKind(null)}>All</button>
              {kinds.map((x) => <button key={x} type="button" className="chip" aria-pressed={kind === x} onClick={() => setKind(x)}>{x}</button>)}
            </div>
          ) : null}
          <div className={s.works}>
            {works.map((x) => (
              <button key={x.id} type="button" className={s.work} onClick={() => onPick(x.id)} aria-label={`${x.title}, ${formatEUR(x.priceCents)}`}>
                <Img small sizes="50vw" src={x.images[0]} alt="" />
                <span className={s.workText}><span className="minw0 ellipsis">{x.title}</span><b>{formatEUR(x.priceCents)}</b></span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={`${s.shopShade} ${scrolled ? s.shopShadeOn : ''}`} aria-hidden="true" />
      {full != null && v ? <StoryFull m={m} from={() => vid.current?.getBoundingClientRect() ?? null} startAt={full} onClose={(at) => { seek(at); setFull(null); }} /> : null}
    </>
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
        <div className={s.detTitle}><span className={`ptitle ${s.name22}`}>{p.title}</span><span className={s.detPrice}>{formatEUR(p.priceCents)}</span></div>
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
