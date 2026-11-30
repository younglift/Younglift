'use client';
// A maker's story video (FIXES 13.6 / 13.7): the ring around her avatar, the clock that plays it, and the full-screen
// player that grows out of the spot it was opened from (300ms ease-out) and shrinks back into it on ✕ / swipe down.
// No video file yet in the demo (`video.src` missing): the poster plays as a still with the captions and progress
// running in time, so the flow is the real one; with a file the same code drives a <video>.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Maker } from '@/lib/types';
import { markStoryWatched } from '@/lib/data';
import Img from './Img';
import Icon from './Icon';
import s from './Story.module.css';

export const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Reduced motion or data saver: no autoplay (FIXES 13.6). */
export const noAutoplay = () => reducedMotion() || (typeof navigator !== 'undefined' && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

/** Her words, line by line, for the captions: split after , . ; ! ? */
export function storyLines(text: string) {
  return text.split(/(?<=[,.;!?])\s+/).map((x) => x.trim()).filter(Boolean);
}
export const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

/** Story time in seconds, looping, advancing only while `running`. `get()` is exact; `t` re-renders 4× a second. */
export function useStoryTime(seconds: number, running: boolean, startAt = 0) {
  const base = useRef(startAt);           // seconds played before the current run
  const since = useRef<number | null>(null);
  const get = useCallback(() => {
    const extra = since.current == null ? 0 : (performance.now() - since.current) / 1000;
    return (base.current + extra) % Math.max(1, seconds);
  }, [seconds]);
  const [t, setT] = useState(startAt);
  useEffect(() => {
    if (!running) return;
    since.current = performance.now();
    const id = window.setInterval(() => setT(get()), 250);
    return () => { base.current = get(); since.current = null; window.clearInterval(id); };
  }, [running, get]);
  /** Jump to a second (e.g. where the full-screen player stopped). */
  const seek = useCallback((at: number) => { base.current = at; if (since.current != null) since.current = performance.now(); setT(at); }, []);
  return { t, get, seek };
}

/** Progress line that moves smoothly: a CSS animation started at the current second, paused when not running. */
export function StoryProgress({ seconds, at, running, className }: { seconds: number; at: number; running: boolean; className?: string }) {
  return (
    <div className={`${s.prog} ${className ?? ''}`} aria-hidden="true">
      {/* remounted only when it starts or stops, so it never jumps while running */}
      <span key={running ? 'run' : 'stop'} style={{ animationDuration: `${seconds}s`, animationDelay: `-${at}s`, animationPlayState: running ? 'running' : 'paused' }} />
    </div>
  );
}

/** The video itself: a looping muted <video> when there is a file, else the poster. Fills its box. */
export function StoryMedia({ m, playing, muted, at, eager }: { m: Maker; playing: boolean; muted: boolean; at: number; eager?: boolean }) {
  const v = useRef<HTMLVideoElement>(null);
  const src = m.video?.src;
  useEffect(() => { const el = v.current; if (!el) return; el.currentTime = at; /* start where the other player was */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  useEffect(() => { const el = v.current; if (!el) return; if (playing) el.play().catch(() => {}); else el.pause(); }, [playing]);
  useEffect(() => {
    const el = v.current; if (!el) return;
    el.muted = muted;
    if (!muted) { el.volume = 0; const t0 = performance.now(); const up = () => { const k = Math.min(1, (performance.now() - t0) / 300); el.volume = k; if (k < 1) requestAnimationFrame(up); }; requestAnimationFrame(up); }
  }, [muted]);
  const poster = m.video?.posterUrl ?? m.coverUrl;
  if (src) return <video ref={v} className={s.media} src={src} poster={poster} muted loop playsInline autoPlay={playing} preload="metadata" />;
  return <Img src={poster} eager={eager} alt={`${m.name} at work`} className={s.media} />;
}

/** Avatar with the story ring (FIXES 13.7): butter = a video you have not watched, grey (cream 30%) = watched,
    no ring = no video. Tap = her video full screen with sound; without a video `onNoVideo` (or nothing). */
export function StoryAvatar({ m, size, onNoVideo, className }: { m: Maker; size: number; onNoVideo?: () => void; className?: string }) {
  const btn = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const has = !!m.video;
  const ring = has ? (m.storyWatched ? s.seen : s.fresh) : s.none;
  return (
    <>
      <button ref={btn} type="button" className={`${s.av} ${ring} ${className ?? ''}`} style={{ width: size, height: size }}
        aria-label={has ? `Watch ${m.name}’s story${m.storyWatched ? '' : ', new'}` : `${m.name}`} onClick={() => (has ? setOpen(true) : onNoVideo?.())}>
        <Img small src={m.portraitUrl} alt="" />
      </button>
      {open ? <StoryFull m={m} from={() => btn.current?.getBoundingClientRect() ?? null} startAt={0} round onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Full screen with sound. Grows from `from()` (the rect it was opened from) and shrinks back into it on close. */
export function StoryFull({ m, from, startAt, round, onClose }: { m: Maker; from: () => DOMRect | null; startAt: number; round?: boolean; onClose: (at: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [ui, setUi] = useState(false);
  const [muted, setMuted] = useState(false);
  const [running, setRunning] = useState(true);
  const sec = m.video?.seconds ?? 20;
  const { t, get } = useStoryTime(sec, running, startAt);
  const closing = useRef(false);
  const drag = useRef<{ y: number; dy: number } | null>(null);

  const geom = (r: DOMRect) => ({ top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: round ? `${r.width / 2}px` : '0px' });
  const full = { top: '0px', left: '0px', width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: '0px' };

  useEffect(() => {
    markStoryWatched(m.id);
    const el = box.current; const r = from();
    if (el && r && !reducedMotion()) {
      el.animate([geom(r), full], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.then(() => setUi(true)).catch(() => setUi(true));
    } else setUi(true);
    window.history.pushState({ uStory: true }, '');
    const pop = () => close(true);
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') window.history.back(); };
    window.addEventListener('popstate', pop); window.addEventListener('keydown', k);
    const b = document.body; const prev = b.style.overflow; b.style.overflow = 'hidden';
    return () => { window.removeEventListener('popstate', pop); window.removeEventListener('keydown', k); b.style.overflow = prev; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** fromHistory: the Back gesture already popped our history entry. */
  function close(fromHistory = false) {
    if (closing.current) return; closing.current = true;
    if (!fromHistory) window.history.back();
    const at = get(); setUi(false); setRunning(false);
    const el = box.current; const r = from();
    const cur = el ? el.getBoundingClientRect() : null;
    if (el && r && cur && !reducedMotion()) {
      el.style.transform = '';
      el.animate([{ ...geom(cur), opacity: 1 }, { ...geom(r), opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).finished.then(() => onClose(at)).catch(() => onClose(at));
    } else onClose(at);
  }

  const q = m.video?.caption ?? m.tagline;
  return createPortal(
    <div className={s.layer} role="dialog" aria-modal="true" aria-label={`${m.name}’s story`}>
      <div ref={box} className={s.full}
        onTouchStart={(e) => { drag.current = { y: e.touches[0].clientY, dy: 0 }; }}
        onTouchMove={(e) => { const d = drag.current; if (!d || !box.current) return; d.dy = Math.max(0, e.touches[0].clientY - d.y); box.current.style.transform = `translateY(${d.dy}px)`; }}
        onTouchEnd={() => { const d = drag.current; drag.current = null; if (!d || !box.current) return; if (d.dy > 90) close(); else box.current.style.transform = ''; }}>
        <StoryMedia m={m} playing={running} muted={muted} at={startAt} eager />
        <div className={`${s.chrome} ${ui ? s.chromeOn : ''}`}>
          <div className={s.shadeTop} /><div className={s.shadeBottom} />
          <button type="button" className={`ic ${s.close}`} aria-label="Close story" onClick={() => close()}><Icon name="close" size={22} /></button>
          <button type="button" className={`ic ${s.sound}`} aria-label={muted ? 'Sound on' : 'Sound off'} aria-pressed={!muted} onClick={() => setMuted(!muted)}><Icon name={muted ? 'sound-off' : 'sound-on'} size={20} /></button>
          <div className={s.foot}>
            <span className={`hand ${s.name}`}>{m.name}</span>
            <p className={s.quote}>“{q}”</p>
            <StoryProgress seconds={sec} at={t} running={running && ui} className={s.fullProg} />
            <span className={s.time}>{clock(t)} / {clock(sec)}</span>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
