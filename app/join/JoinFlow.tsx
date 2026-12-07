'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { CODE_LENGTH, DEMO_CODE, RESEND_SECONDS, appleOn, demoMode, googleOn, saveProfile, sendCode, signInWith, useAuth, verifyCode } from '@/lib/auth';
import { peekIntent, safeNext, type Intent } from '@/lib/auth/gate';
import { markJoined } from '@/components/u/AuthReturn';
import Icon from '@/components/u/Icon';
import Img from '@/components/u/Img';
import Logo from '@/components/u/Logo';
import Wash from '@/components/u/Wash';
import { useNow } from '@/lib/useData';
import s from './join.module.css';

type Step = 'start' | 'email' | 'code' | 'name';
const EMAIL_KEY = 'uplift-join-email';
const SENT_KEY = 'uplift-join-sent';
const read = (k: string) => { try { return sessionStorage.getItem(k) ?? ''; } catch { return ''; } };
const write = (k: string, v: string) => { try { sessionStorage.setItem(k, v); } catch { /* private mode */ } };

const TILES = [
  { img: '/img/mara.jpg', alt: 'Mara at her wheel', name: 'Mara' },
  { img: '/img/crochet-bag.jpg', alt: 'Crochet bag by Ula', name: 'Ula' },
  { img: '/img/pink-necklace-worn.jpg', alt: 'Pink stone necklace by Inez', name: 'Inez' },
  { img: '/img/ripple-bowl.jpg', alt: 'Ripple bowl', name: '' },
];

/** The sentence under "Join Uplift": says what they were about to do. */
function lead(kind: Intent['kind'] | null, t: string) {
  switch (kind) {
    case 'save': return t ? `To save ${t} and come back to it any time.` : 'To save pieces and come back to them any time.';
    case 'follow': return t ? `To follow ${t} and see her new pieces first.` : 'To follow makers and see their new pieces first.';
    case 'bag': return t ? `To put ${t} in your bag and buy straight from the maker.` : 'To buy straight from the maker.';
    case 'message': return t ? `To write to ${t} and ask her anything.` : 'To write to makers and ask them anything.';
    case 'request': return t ? `To ask ${t} to make something for you.` : 'To ask a maker to make something for you.';
    case 'sell': return 'Same account for buying and selling. Next, you apply with your work.';
    case 'checkout': return 'To pay and follow your order.';
    default: return 'Save pieces, follow makers and buy straight from them.';
  }
}

const AppleMark = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.5 2-3.6-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9s-1.9-.9-3.1-.8c-1.6 0-3 .9-3.8 2.3-1.6 2.8-.4 7 1.2 9.3.8 1.1 1.7 2.4 2.9 2.3 1.2 0 1.6-.7 3-.7s1.8.7 3.1.7c1.3 0 2.1-1.1 2.8-2.3.9-1.3 1.3-2.6 1.3-2.6s-2.5-1-2.5-3.7zM14.1 5.5c.6-.8 1.1-1.8 1-2.9-.9 0-2.1.6-2.7 1.4-.6.7-1.1 1.8-1 2.8 1 .1 2.1-.5 2.7-1.3z" /></svg>;
const GoogleMark = () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M20 12.2h-8M20 12a8 8 0 1 1-2.3-5.7" /></svg>;
const MailMark = () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="3" /><path d="M4 7l8 6 8-6" /></svg>;

export default function JoinFlow() {
  const router = useRouter();
  const sp = useSearchParams();
  const step = (sp.get('step') as Step) || 'start';
  const next = safeNext(sp.get('next'));
  const kind = (sp.get('for') as Intent['kind'] | null) ?? peekIntent()?.intent.kind ?? null;
  const t = sp.get('t') ?? '';
  const from = sp.get('from') ?? '';
  const { ready, user } = useAuth();
  const go = (st: Step, replace = false) => {
    const q = new URLSearchParams(sp.toString());
    if (st === 'start') q.delete('step'); else q.set('step', st);
    (replace ? router.replace : router.push)(`/join?${q.toString()}`);
  };
  const finish = (isNew: boolean, to = next) => { markJoined(isNew); write(SENT_KEY, ''); router.replace(to); };

  // Already signed in (another tab, or the session was still loading when they tapped): straight back.
  const checked = useRef(false);
  useEffect(() => {
    if (!ready || checked.current) return;
    checked.current = true;
    if (user && step !== 'name') finish(!user.firstName);
    if (!user && (step === 'code' || step === 'name') && !read(EMAIL_KEY)) go('email', true);
  });

  const back = () => (window.history.length > 1 ? router.back() : router.replace(step === 'start' ? next : '/join'));

  return (
    <>
      <Wash src={step === 'start' ? '/img/mara.jpg' : '/img/plates.jpg'} />
      <main className={`${s.page} ${s.in}`} key={step}>
        {step === 'start' ? <Start kind={kind} t={t} from={from} back={back} onEmail={() => go('email')} onOAuth={(p) => { markJoined(false); signInWith(p, next); }} /> : null}
        {step === 'email' ? <EmailStep back={back} onSent={() => go('code')} /> : null}
        {step === 'code' ? <CodeStep back={back} onChange={() => go('email', true)} onDone={(isNew) => (isNew ? go('name', true) : finish(false))} /> : null}
        {step === 'name' ? <NameStep onDone={(to) => finish(true, to)} /> : null}
      </main>
    </>
  );
}

/* 20 · Join Uplift (variant B) */
function Start({ kind, t, from, back, onEmail, onOAuth }: { kind: Intent['kind'] | null; t: string; from: string; back: () => void; onEmail: () => void; onOAuth: (p: 'google' | 'apple') => void }) {
  return (
    <>
      <div className={s.top}>
        <button type="button" className={s.back} onClick={back}><Icon name="back" size={18} /><span>{from || 'Back'}</span></button>
        <span className={s.logo}><Logo height={30} /></span>
        <span />
      </div>
      <div className={s.collage} aria-hidden="true">
        {TILES.map((x) => <div key={x.img} className={s.tile}><Img src={x.img} alt="" eager />{x.name ? <span className={`hand ${s.tileName}`}>{x.name}</span> : null}</div>)}
      </div>
      <div className={s.spacer} />
      <h1 className={`hand ${s.title}`}>Join Uplift</h1>
      <p className={`m ${s.lead}`}>{lead(kind, t)}</p>
      {appleOn ? (
        <>
          <button type="button" className={`cta ${s.btn}`} onClick={() => onOAuth('apple')}><AppleMark />Continue with Apple</button>
          <div className={s.pair}>
            {googleOn ? <button type="button" className={`sec g ${s.btn}`} onClick={() => onOAuth('google')}><GoogleMark />Google</button> : null}
            <button type="button" className={`sec g ${s.btn}`} onClick={onEmail}><MailMark />Email</button>
          </div>
        </>
      ) : (
        <>
          <button type="button" className={`cta ${s.btn}`} onClick={onEmail}><MailMark />Continue with email</button>
          {googleOn ? <button type="button" className={`sec g ${s.btn}`} onClick={() => onOAuth('google')}><GoogleMark />Continue with Google</button> : null}
        </>
      )}
      <p className={`m ${s.fine}`}>No password. By continuing you agree to the <Link href="/terms" className={s.fineLink}>Terms</Link> and the <Link href="/privacy" className={s.fineLink}>Privacy policy</Link>.</p>
    </>
  );
}

/* 21 · Your email */
function EmailStep({ back, onSent }: { back: () => void; onSent: () => void }) {
  const [email, setEmail] = useState(() => read(EMAIL_KEY));
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true); setErr('');
    const r = await sendCode(email);
    setBusy(false);
    if (r.ok) { write(EMAIL_KEY, email.trim().toLowerCase()); write(SENT_KEY, String(Date.now())); onSent(); return; }
    setErr(r.reason === 'email' ? 'Please check your email address.' : r.reason === 'wait' ? `Too many tries. Please wait ${r.seconds ?? RESEND_SECONDS} seconds and try again.` : 'Something went wrong. Check your connection and try again.');
  };
  return (
    <>
      <div className="u-head"><button type="button" className={s.back} onClick={back}><Icon name="back" size={18} /><span>Join</span></button></div>
      <h1 className={`hand ${s.h1}`}>Your email</h1>
      <form className={`g ${s.card}`} onSubmit={submit} noValidate>
        <p className={`m ${s.text}`}>We’ll email you a 6-digit code. New here or coming back, it’s the same step.</p>
        <label className="fld"><span className="lbl m">Email</span>
          <input className="inp" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} autoFocus value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} aria-describedby={err ? 'email-err' : undefined} />
        </label>
        {err ? <p id="email-err" className={s.err} role="alert">{err}</p> : null}
        <button type="submit" className="cta" disabled={busy || !email.trim()}>{busy ? 'Sending…' : 'Send me a code'}</button>
      </form>
      <p className={`m ${s.note}`}>We only email about your account and orders. No newsletters unless you ask for them.</p>
    </>
  );
}

/* 22 · Check your email: six boxes, iOS fills the code from Mail, the 6th digit signs in */
function CodeStep({ back, onChange, onDone }: { back: () => void; onChange: () => void; onDone: (isNew: boolean) => void }) {
  const email = read(EMAIL_KEY);
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [focus, setFocus] = useState(true);
  const now = useNow(1000);
  const sentAt = Number(read(SENT_KEY)) || 0;
  const [resentAt, setResentAt] = useState(sentAt);
  const wait = Math.max(0, Math.ceil((resentAt + RESEND_SECONDS * 1000 - now) / 1000));
  const input = useRef<HTMLInputElement>(null);
  const check = async (c: string) => {
    setBusy(true); setErr('');
    const r = await verifyCode(email, c);
    setBusy(false);
    if (r.ok) { onDone(r.isNew); return; }
    setCode(''); input.current?.focus();
    setErr(r.reason === 'wrong' ? 'That code isn’t right, or it has expired. Check the newest email, or send a new code.' : 'Something went wrong. Check your connection and try again.');
  };
  const onInput = (v: string) => {
    const c = v.replace(/\D/g, '').slice(0, CODE_LENGTH);
    setCode(c); if (err) setErr('');
    if (c.length === CODE_LENGTH && !busy) check(c);
  };
  const resend = async () => {
    const r = await sendCode(email);
    if (r.ok) { const t = Date.now(); write(SENT_KEY, String(t)); setResentAt(t); setErr(''); setCode(''); input.current?.focus(); }
    else setErr(r.reason === 'wait' ? `Please wait ${r.seconds ?? RESEND_SECONDS} seconds before asking for a new code.` : 'Something went wrong. Check your connection and try again.');
  };
  const mm = `${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}`;
  return (
    <>
      <div className="u-head"><button type="button" className={s.back} onClick={back}><Icon name="back" size={18} /><span>Email</span></button></div>
      <h1 className={`hand ${s.h1}`}>Check your email</h1>
      <div className={`g ${s.card}`}>
        <p className={`m ${s.text}`}>We sent a 6-digit code to <b className="ink">{email}</b>. It works for 10 minutes.</p>
        <div className={s.code} onClick={() => input.current?.focus()}>
          {Array.from({ length: CODE_LENGTH }, (_, i) => (
            <span key={i} className={s.box} aria-hidden="true" data-on={focus && (i === code.length || (code.length === CODE_LENGTH && i === CODE_LENGTH - 1))} data-bad={!!err}>{code[i] ?? ''}</span>
          ))}
          <input ref={input} className={s.codeInput} aria-label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]*" maxLength={CODE_LENGTH} autoFocus
            value={code} disabled={busy} onChange={(e) => onInput(e.target.value)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} aria-invalid={!!err} aria-describedby={err ? 'code-err' : undefined} />
        </div>
        {err ? <p id="code-err" className={s.err} role="alert">{err}</p> : null}
        <p className={`m ${s.text}`}>{busy ? 'Checking…' : demoMode ? `Demo mode (no Supabase keys): the code is ${DEMO_CODE}.` : 'The 6th digit signs you in, no button needed.'}</p>
      </div>
      <div className="col gap-8">
        <span className="m t-small">Didn’t get it? Check spam, or</span>
        <div className={s.again}>
          <button type="button" className="sec gs" disabled={wait > 0} onClick={resend}>{wait > 0 ? `Send again in ${mm}` : 'Send again'}</button>
          <button type="button" className="sec gs" onClick={onChange}>Change email</button>
        </div>
      </div>
    </>
  );
}

/* 23 · Nice to meet you (new accounts only) */
function NameStep({ onDone }: { onDone: (to?: string) => void }) {
  const { user } = useAuth();
  const [name, setName] = useState(user?.firstName ?? '');
  const [notify, setNotify] = useState(false);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async (to?: string) => {
    setTried(true);
    if (!name.trim() || busy) return;
    setBusy(true); setErr('');
    const ok = await saveProfile({ firstName: name, notifyDrops: notify });
    setBusy(false);
    if (ok) onDone(to); else setErr('Couldn’t save that. Check your connection and try again.');
  };
  return (
    <>
      <div className={s.progress} aria-label="Step 3 of 3"><span data-on="true" /><span data-on="true" /><span data-on="true" /></div>
      <h1 className={`hand ${s.h1}`}>Nice to meet you</h1>
      <form className={`g ${s.card}`} onSubmit={(e) => { e.preventDefault(); save(); }} noValidate>
        <label className="fld"><span className="lbl m">First name</span>
          <input className="inp" autoComplete="given-name" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !name.trim()} aria-describedby="name-help" />
          <span id="name-help" className="m t-meta">{tried && !name.trim() ? 'Please add your first name.' : 'Makers see it on your orders and messages.'}</span>
        </label>
        <label className={s.check}>
          <input type="checkbox" className="sr" checked={notify} onChange={() => setNotify(!notify)} />
          <span className={`chk ${s.chkBox} ${notify ? 'on' : ''}`} aria-hidden="true">{notify ? <Icon name="check" size={14} /> : null}</span>
          <span>Email me when makers I follow drop new pieces<span className="m t-meta col">Off by default. Change it any time in your profile.</span></span>
        </label>
        {err ? <p className={s.err} role="alert">{err}</p> : null}
        <button type="submit" className="cta" disabled={busy}>{busy ? 'Saving…' : 'Done'}</button>
      </form>
      <button type="button" className={`gs ${s.maker}`} onClick={() => save('/sell/apply')}>
        <span className="grow"><b>I make things too</b><small className="m">Apply to sell with this same account</small></span>
        <Icon name="chevron" size={18} />
      </button>
    </>
  );
}
