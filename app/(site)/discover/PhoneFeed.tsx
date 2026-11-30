'use client';
// Phone For you (FIXES P13, docs/design/DISCOVER.md §1, reference docs/design/screens/png/p13-final.jpg).
// Up/down = next piece (snap, one per swipe; makers mixed, see getForYou). Sideways = Product → "<Name>'s shop".
// Taps on the photo change its photos (right ⅔ next, left ⅓ previous); swipes change the page. They never mix.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { ForYouPiece, Maker, Product } from '@/lib/types';
import { CATEGORY_LABEL, markHintsSeen, toggleFollow } from '@/lib/data';
import { formatEUR, formatEURExact, shipsLine } from '@/lib/format';
import { FollowButton, SaveButton, useAddToBag } from '@/components/u/Bits';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import { StoryAvatar, StoryFull, StoryMedia, StoryProgress, noAutoplay, storyLines, useStoryTime } from '@/components/u/Story';
import s from './phone.module.css';

/** The index of the screen's own piece in the maker's pieces (FIXES 13.2). */
const pieceIndex = (it: ForYouPiece) => Math.max(0, it.products.findIndex((p) => p.id === it.pieceId));
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** FIXES 13.9: the second tab is the maker's shop, named after the maker of the piece on screen. */
export const shopName = (m: Maker) => `${m.name}’s shop`;
/** Photos of one piece: the tall hero made for the screen first (FIXES 11.1), then the other photos. */
const photosOf = (p: Product) => [p.hero?.tall ?? p.images[0], ...p.images.slice(1)];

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
  // FIXES 13.3: first visit only, 1.2s after opening, the feed nudges up 48px and back (the edge of the next piece shows).
  const nudge = useRef<Animation | undefined>(undefined);
  useEffect(() => {
    if (!firstVisit) return;
    if (reduced()) { markHintsSeen(); return; }
    const t = window.setTimeout(() => {
      nudge.current = feed.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-48px)', offset: 0.45 }, { transform: 'translateY(0)' }], { duration: 900, easing: 'cubic-bezier(.2,.8,.2,1)' });
      markHintsSeen();
    }, 1200);
    return () => window.clearTimeout(t);
  }, [firstVisit]);
  return (
    <div className={s.feed} ref={feed} onScroll={onScroll} onTouchStart={() => nudge.current?.cancel()}>
      {items.map((it, i) => (
        <section key={it.pieceId} className={s.mk} aria-label={`${it.products[pieceIndex(it)]?.title ?? ''} by ${it.maker.name}`} data-maker={it.maker.name}>
          {Math.abs(i - cur) <= 1
            ? <Screen item={it} inBag={inBag} active={i === cur} peek={firstVisit && i === 0} />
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
  useEffect(() => { setOn(!!m.isFollowing); }, [m.isFollowing]);
  return (
    <button type="button" className={`${s.fw} ${on ? s.fwOn : ''}`} aria-pressed={on} aria-label={on ? `Following ${m.name}` : `Follow ${m.name}`}
      onClick={() => { setOn(!on); toggleFollow(m.id); }}>{on ? 'Following' : 'Follow'}</button>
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
  const k = Math.min(pic, photos.length - 1);
  const added = inBag.has(p.id);
  const go = (i: number) => { const l = lay.current; if (l) l.scrollTo({ left: i * l.clientWidth, behavior: reduced() ? 'auto' : 'smooth' }); };
  // FIXES 10.1 / 11.2 / 12.1: native snap only; while you swipe only the tab underline moves (one rAF), nothing else.
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const line = useRef<HTMLSpanElement>(null);
  const frame = useRef(0);
  const paint = () => {
    const l = lay.current; if (!l) return;
    const f = Math.max(0, Math.min(1, l.scrollLeft / (l.clientWidth || 1)));
    const a = tabRefs.current[0], b = tabRefs.current[1];
    if (a && b && line.current) {
      line.current.style.transform = `translateX(${a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f}px)`;
      line.current.style.width = `${a.offsetWidth + (b.offsetWidth - a.offsetWidth) * f}px`;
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
  // FIXES 13.8: first visit only, the second photo peeks for 0.6s on the first piece, then goes back (no text)
  useEffect(() => {
    if (!peek || reduced() || photos.length < 2) return;
    const a = window.setTimeout(() => setPic(1), 2400);
    const b = window.setTimeout(() => setPic(0), 3000);
    return () => { window.clearTimeout(a); window.clearTimeout(b); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peek]);

  /** FIXES 13.8: tap the right ⅔ = next photo, the left ⅓ = previous. No loop. */
  const tapPhoto = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX - r.left > r.width / 3) { if (k < photos.length - 1) setPic(k + 1); } else if (k > 0) setPic(k - 1);
  };
  const action = () => {
    if (p.sold || p.sizes) return router.push(`/p/${p.id}`);
    if (!added) add(p);
  };
  const label = p.sold ? 'Sold · see similar' : p.heldByOther ? 'In someone’s bag' : added ? 'In your bag' : p.sizes ? 'Choose size' : 'Add to bag';

  return (
    <>
      <div className={s.lay} ref={lay} onScroll={onLay}>
        {/* 1 · Product: the photo full screen (FIXES 11.1), no sticker (FIXES 13.3) */}
        <div className={s.pan}>
          <div className={s.photos} onClick={tapPhoto} aria-hidden="true">
            {photos.map((u, i) => (
              <Img key={p.id + i} src={u} eager={active && i === 0} alt="" className={`${s.hero} ${i === k ? s.heroOn : ''}`} />
            ))}
          </div>
          <span className="sr-only">{`${p.title} by ${m.name}, photo ${k + 1} of ${photos.length}`}</span>
          <div className={s.shadeTop} /><div className={s.shadeBottom} />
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
          {photos.length > 1 ? (
            <div className={s.dots} aria-hidden="true">{photos.map((_, i) => <span key={i} className={i === k ? s.dotOn : ''} />)}</div>
          ) : null}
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
        <div className={`${s.pan} ${s.panDark}`}>
          {panel === 1 || active ? <Shop item={item} active={active && panel === 1} onPick={(id) => { setPid(id); setPic(0); go(0); }} /> : null}
        </div>
      </div>
      {/* one fixed layer per screen: the tabs never move during a sideways swipe */}
      <div className={s.top}>
        <Tabs labels={['Product', shopName(m)]} on={panel} go={go} line={line} tabRefs={tabRefs} />
      </div>
      {details ? createPortal(<Details p={p} m={m} added={added} label={label} action={action} onClose={() => setDetails(false)} />, document.body) : null}
    </>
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
              <span className={s.rate}>{m.rating ? <><Icon name="star" size={12} filled /> {m.rating.avg.toFixed(1)} · {m.rating.count} {m.rating.count === 1 ? 'review' : 'reviews'}</> : 'No reviews yet'}</span>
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
                <Img small src={x.images[0]} alt="" />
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
