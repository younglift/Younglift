'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Category } from '@/lib/types';
import { getMyMaker, submitShop, uploadImage } from '@/lib/data';
import { useAuth } from '@/lib/auth';
import { useData } from '@/lib/useData';
import Icon from '@/components/u/Icon';
import Img from '@/components/u/Img';
import Loading from '@/components/u/Loading';
import v from '@/components/u/v2.module.css';

/** Studio v2 · 3 Your shop → 4 About you → 5 Show 3 pieces → Send to Uplift (Matas 2026-12-08, studio-v2/03–05).
    "Send to Uplift" makes the shop (hidden), its pieces and the application in one go (submitShop). */
const CATS: [Category, string][] = [['jewelry', 'Jewellery'], ['ceramics', 'Ceramics'], ['crochet', 'Knit & crochet'], ['leather', 'Leather'], ['prints', 'Prints'], ['wood', 'Wood'], ['other', 'Other']];
const ABOUT_MAX = 600;
const MAX_PIECES = 10;
const DRAFT = 'uplift-shop-draft';

type Piece = { title: string; price: string; imageUrl: string };
type Draft = { step: 1 | 2 | 3; name: string; shopName: string; city: string; cats: Category[]; portraitUrl: string; about: string; link: string; pieces: Piece[]; self: boolean };
const empty: Draft = { step: 1, name: '', shopName: '', city: '', cats: [], portraitUrl: '', about: '', link: '', pieces: [], self: false };
const cents = (s: string) => Math.round(Number(s.replace(',', '.').replace(/[^\d.]/g, '')) * 100) || 0;

export default function Apply() {
  const router = useRouter();
  const { user } = useAuth();
  const [mine] = useData(getMyMaker);
  const [d, setD] = useState<Draft>(empty);
  const [loaded, setLoaded] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState<'' | 'photo' | 'piece' | 'send'>('');
  const [adding, setAdding] = useState<Piece | null>(null);
  const facePick = useRef<HTMLInputElement>(null);
  const piecePick = useRef<HTMLInputElement>(null);

  // keep the draft if the page reloads (photos are already uploaded, only their addresses are kept)
  useEffect(() => { try { const raw = sessionStorage.getItem(DRAFT); if (raw) setD({ ...empty, ...JSON.parse(raw) }); } catch { /* */ } setLoaded(true); }, []);
  useEffect(() => { if (loaded) try { sessionStorage.setItem(DRAFT, JSON.stringify(d)); } catch { /* */ } }, [d, loaded]);
  useEffect(() => { if (user?.firstName && !d.name) setD((x) => ({ ...x, name: user.firstName! })); }, [user?.firstName, d.name]);

  if (mine === undefined || !loaded) return <Loading />;
  if (mine) return (
    <><div className={v.bg} /><main className={v.page}>
      <div className={v.card}><b>You already have a shop</b><span className={v.hint}>Open your studio to finish it.</span></div>
      <Link href="/studio" className={`cta ${v.cta}`}>Open your studio</Link>
    </main></>
  );

  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const ok1 = !!(d.name.trim() && d.shopName.trim() && d.city.trim() && d.cats.length && d.portraitUrl);
  const ok2 = !!d.about.trim();
  const ready = d.pieces.filter((p) => p.title.trim() && cents(p.price) > 0 && p.imageUrl);
  const ok3 = ready.length >= 3 && d.self;
  const go = (step: Draft['step']) => { setTried(false); set({ step }); window.scrollTo(0, 0); };
  const back = () => (d.step === 1 ? router.push('/sell') : go((d.step - 1) as Draft['step']));
  const up = async (f: File | undefined, kind: 'photo' | 'piece', then: (url: string) => void) => {
    if (!f) return; setBusy(kind);
    try { then(await uploadImage(f)); } catch { /* the toast says what went wrong */ } finally { setBusy(''); }
  };
  const send = async () => {
    setTried(true); if (!ok3 || busy) return;
    setBusy('send');
    try {
      await submitShop({ name: d.name.trim(), shopName: d.shopName.trim(), city: d.city.trim(), categories: d.cats, portraitUrl: d.portraitUrl, about: d.about.trim(), link: d.link.trim() || undefined,
        pieces: ready.map((p) => ({ title: p.title.trim(), priceCents: cents(p.price), imageUrl: p.imageUrl })), makesItself: d.self });
      try { sessionStorage.removeItem(DRAFT); } catch { /* */ }
      router.replace('/studio');
    } catch { setBusy(''); }   // the toast says what went wrong; the draft stays
  };
  const titles = ['Your shop', 'About you', 'Show 3 pieces'];
  const backLabel = d.step === 1 ? 'Back' : titles[d.step - 2];

  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <div className={v.top}>
          <button type="button" className={v.backLink} onClick={back}><Icon name="back" size={18} /><span>{backLabel}</span></button>
          <span className={v.title}>{titles[d.step - 1]}</span><span />
        </div>
        <div className={v.steps} aria-label={`Step ${d.step} of 3`}>{[1, 2, 3].map((i) => <span key={i} data-on={i <= d.step} />)}</div>

        {d.step === 1 ? (<>
          <div className={v.faceRow}>
            <button type="button" className={v.face} onClick={() => facePick.current?.click()} aria-label="Add your photo">
              {d.portraitUrl ? <Img src={d.portraitUrl} alt="" /> : null}
              <span className={v.faceBadge}><Icon name="camera" size={14} /></span>
            </button>
            <span>{busy === 'photo' ? 'Uploading…' : 'Your photo · a face works best'}</span>
            <input ref={facePick} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { void up(e.target.files?.[0], 'photo', (u) => set({ portraitUrl: u })); e.target.value = ''; }} />
          </div>
          {!user?.firstName ? <label className={v.field}><span className={v.label}>Your first name</span><input className="inp" maxLength={40} autoComplete="given-name" value={d.name} onChange={(e) => set({ name: e.target.value })} aria-invalid={tried && !d.name.trim() ? true : undefined} /></label> : null}
          <label className={v.field}><span className={v.label}>Shop name</span><input className="inp" maxLength={60} value={d.shopName} onChange={(e) => set({ shopName: e.target.value })} aria-invalid={tried && !d.shopName.trim() ? true : undefined} /></label>
          <label className={v.field}><span className={v.label}>City</span><input className="inp" maxLength={60} autoComplete="address-level2" value={d.city} onChange={(e) => set({ city: e.target.value })} aria-invalid={tried && !d.city.trim() ? true : undefined} /></label>
          <div className={v.field}>
            <span className={v.label}>What do you make?</span>
            <div className={v.chips}>{CATS.map(([c, l]) => <button key={c} type="button" className="chip" aria-pressed={d.cats.includes(c)} onClick={() => set({ cats: d.cats.includes(c) ? d.cats.filter((x) => x !== c) : [...d.cats, c] })}>{l}</button>)}</div>
          </div>
          {tried && !ok1 ? <p className={v.error} role="alert">Add your photo, shop name, city and what you make.</p> : null}
        </>) : null}

        {d.step === 2 ? (<>
          <p className={v.hint}>Tell us who you are, how you started and how you make your pieces. A few sentences are enough.</p>
          <label className={v.field}>
            <textarea className="inp" aria-label="About you" rows={8} maxLength={ABOUT_MAX} value={d.about} onChange={(e) => set({ about: e.target.value })} aria-invalid={tried && !ok2 ? true : undefined} />
            <span className={v.counter}>{d.about.length} / {ABOUT_MAX}</span>
          </label>
          <label className={v.field}><span className={v.label}>Instagram or website · optional</span><input className="inp" maxLength={300} value={d.link} onChange={(e) => set({ link: e.target.value })} placeholder="@yourshop" /></label>
          {tried && !ok2 ? <p className={v.error} role="alert">Write a few words about you.</p> : null}
        </>) : null}

        {d.step === 3 ? (<>
          <div className={`${v.card} ${v.note}`}>
            <span className={v.ic}><Icon name="eye" /></span>
            <span><b>We curate every shop</b><p>We check that it’s made by you, by hand, and that it’s well finished. We reply within 3 days.</p></span>
          </div>
          <div className={v.grid}>
            {d.pieces.map((p, i) => (
              <div key={`${p.imageUrl}${i}`} className={v.tile}>
                <div className={v.tilePhoto}><Img src={p.imageUrl} alt="" /><button type="button" className={v.remove} aria-label={`Remove ${p.title}`} onClick={() => set({ pieces: d.pieces.filter((_, j) => j !== i) })}><Icon name="close" size={16} /></button></div>
                <div className={v.tileMeta}><span>{p.title}</span><span>{p.price}€</span></div>
              </div>
            ))}
            {d.pieces.length < MAX_PIECES && !adding ? (
              <div className={v.tile}>
                <button type="button" className={v.add} onClick={() => setAdding({ title: '', price: '', imageUrl: '' })} aria-label="Add a piece"><Icon name="camera" size={24} /></button>
                <span className={v.addLabel}>Add a piece</span>
              </div>
            ) : null}
          </div>
          {adding ? (
            <div className={v.card}>
              <div className={v.pieceForm}>
                <button type="button" className={v.add} onClick={() => piecePick.current?.click()} aria-label="Add a photo of the piece">
                  {adding.imageUrl ? <Img src={adding.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} /> : busy === 'piece' ? <span className={v.addLabel}>…</span> : <Icon name="camera" size={22} />}
                </button>
                <div className={v.field}>
                  <input className="inp" placeholder="Name" maxLength={80} value={adding.title} onChange={(e) => setAdding({ ...adding, title: e.target.value })} />
                  <input className="inp" placeholder="Price (€)" inputMode="decimal" maxLength={9} value={adding.price} onChange={(e) => setAdding({ ...adding, price: e.target.value.replace(/[^\d.,]/g, '') })} />
                </div>
              </div>
              <input ref={piecePick} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; void up(f, 'piece', (u) => setAdding((a) => (a ? { ...a, imageUrl: u } : a))); }} />
              <div className="row gap-8">
                <button type="button" className="sec gs" style={{ flex: 1 }} onClick={() => setAdding(null)}>Cancel</button>
                <button type="button" className="cta" style={{ flex: 1 }} disabled={!adding.imageUrl || !adding.title.trim() || cents(adding.price) <= 0 || busy === 'piece'}
                  onClick={() => { set({ pieces: [...d.pieces, { ...adding, title: adding.title.trim() }] }); setAdding(null); }}>Add</button>
              </div>
            </div>
          ) : null}
          <label className={v.toggleRow}>
            <span className="row gap-8"><span className={v.ic}><Icon name="check" size={16} /></span>I make these pieces myself</span>
            <button type="button" role="switch" className="tg" aria-checked={d.self} aria-label="I make these pieces myself" onClick={() => set({ self: !d.self })}><i /></button>
          </label>
          {tried && !ok3 ? <p className={v.error} role="alert">{ready.length < 3 ? 'Add 3 pieces with a photo, name and price.' : 'Uplift is only for pieces you make yourself.'}</p> : null}
        </>) : null}
      </main>
      <div className={v.foot}>
        {d.step === 3 ? <span className={v.footNote}>{Math.min(ready.length, 3)} of 3 added{ready.length > 3 ? ` · ${ready.length} pieces` : ''}</span> : null}
        {d.step === 1 ? <button type="button" className={`cta ${v.cta}`} disabled={busy === 'photo'} onClick={() => (ok1 ? go(2) : setTried(true))}>Continue</button> : null}
        {d.step === 2 ? <button type="button" className={`cta ${v.cta}`} onClick={() => (ok2 ? go(3) : setTried(true))}>Continue</button> : null}
        {d.step === 3 ? <button type="button" className={`cta ${v.cta}`} disabled={busy !== ''} onClick={send}>{busy === 'send' ? 'Sending…' : 'Send to Uplift'}</button> : null}
      </div>
    </>
  );
}
