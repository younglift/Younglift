'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import type { CustomRequest } from '@/lib/types';
import {
  BUDGET_LABEL, declineRequest, getMyMaker, getStudioMessages, getStudioRequests, getStudioReviews, getStudioThreads,
  liveChat, markStudioThreadRead, replyAsMaker, replyToReview, sendPrivateListing, uploadImage,
} from '@/lib/data';
import { ago, clock, formatEUR, shortDate } from '@/lib/format';
import { useData } from '@/lib/useData';
import { CHAT_ACCEPT, fileProblem } from '@/lib/chatFiles';
import { toast } from '@/components/u/Toast';
import Loading from '@/components/u/Loading';
import ChatDocument from '@/components/u/ChatDocument';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import { Close, Send } from '@/components/u/Icons';
import v from '@/components/u/v2.module.css';
import s from '../studio.module.css';
import m from './msg.module.css';

const euros = (v: string) => Math.round(parseFloat(v.replace(',', '.').replace(/[^0-9.]/g, '')) * 100) || 0;
type Tab = 'all' | 'orders' | 'requests';
type Threads = Awaited<ReturnType<typeof getStudioThreads>>;

export default function StudioMessagesPage() {
  return <Suspense fallback={<Loading />}><StudioMessages /></Suspense>;
}

/** Studio v2 · 12 Messages (Matas 2026-12-08): All / Orders / Requests, unread with a dot, order number tag. ?b= opens a thread. */
function StudioMessages() {
  const q = useSearchParams();
  const router = useRouter();
  const buyer = q.get('b');
  const view = q.get('view');
  const [me] = useData(getMyMaker);
  const [reqs] = useData(getStudioRequests);
  const [threads] = useData(getStudioThreads);
  const [reviews] = useData(getStudioReviews);
  const [tab, setTab] = useState<Tab>('all');
  if (!me || !reqs || !threads || !reviews) return <Loading />;
  const go = (qs: string) => router.push('/studio/messages' + qs, { scroll: true });

  if (buyer) {
    const t = threads.find((x) => x.buyer === buyer);
    return <Thread buyer={buyer} name={t?.name ?? 'Buyer'} orderNo={t?.orderNo} onBack={() => go('')} />;
  }
  if (view === 'reviews') return (
    <><div className={v.bg} /><main className={v.page}>
      <div className={v.top}><button type="button" className={v.backLink} onClick={() => go('')}><Icon name="back" size={20} /> Messages</button><span className={v.title}>Reviews</span><span /></div>
      {reviews.map((r) => <ReviewReply key={r.id} r={r} />)}
      {!reviews.length ? <p className={m.empty}>No reviews yet. Buyers can review after their order arrives.</p> : null}
    </main></>
  );

  const openReqs = reqs.filter((r) => r.status === 'sent' || r.status === 'replied');
  const reqThreads = threads.filter((t) => t.request);
  const reqCount = openReqs.length + reqThreads.filter((t) => t.unread).length;
  const shown = tab === 'orders' ? threads.filter((t) => t.orderNo) : tab === 'requests' ? reqThreads : threads;
  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <h1 className={m.title}>Messages</h1>
        <div className={m.seg} role="group" aria-label="Show">
          <button type="button" aria-pressed={tab === 'all'} onClick={() => setTab('all')}>All</button>
          <button type="button" aria-pressed={tab === 'orders'} onClick={() => setTab('orders')}>Orders</button>
          <button type="button" aria-pressed={tab === 'requests'} onClick={() => setTab('requests')}>{reqCount ? `Requests · ${reqCount}` : 'Requests'}</button>
        </div>
        {tab === 'requests' ? openReqs.map((r) => <Request key={r.id} r={r} />) : null}
        {shown.length ? <List threads={shown} onOpen={(b) => go('?b=' + encodeURIComponent(b))} /> : (
          tab === 'requests' && openReqs.length ? null : <p className={m.empty}>{tab === 'orders' ? 'Messages about orders show up here.' : tab === 'requests' ? (me.customRequestsOpen ? 'No custom requests yet.' : 'Custom requests are closed. Turn them on in Your shop.') : 'No messages yet. Buyers can write to you from your shop and pieces.'}</p>
        )}
        {tab === 'all' && reviews.length ? <button type="button" className={m.reviewsLink} onClick={() => go('?view=reviews')}><span>Reviews · {reviews.length}</span><Icon name="chevron" size={18} /></button> : null}
      </main>
    </>
  );
}

function preview(t: Threads[number]) {
  const body = t.last.text || (t.last.imageUrl ? 'Photo' : t.last.fileName ? t.last.fileName : 'Attachment');
  return (t.last.fromMe ? '' : 'You: ') + body;
}

function List({ threads, onOpen }: { threads: Threads; onOpen: (buyer: string) => void }) {
  return (
    <div className={m.list}>
      {threads.map((t) => (
        <button key={t.buyer} type="button" className={`${m.item} ${t.unread ? m.unread : ''}`} onClick={() => onOpen(t.buyer)} aria-label={`${t.name}${t.unread ? ', unread' : ''}`}>
          <span className={m.av} aria-hidden="true">{t.name.slice(0, 1).toUpperCase()}</span>
          <span className={m.text}>
            <span className={m.name}><span>{t.name}</span>{t.orderNo ? <span className={m.tag}>#{t.orderNo}</span> : t.request ? <span className={m.tag}>Request</span> : null}</span>
            <span className={m.last}>{preview(t)}</span>
          </span>
          <span className={m.side}><span className={m.when}>{ago(t.last.at)}</span>{t.unread ? <span className={m.dot} /> : null}</span>
        </button>
      ))}
    </div>
  );
}

function Thread({ buyer, name, orderNo, onBack }: { buyer: string; name: string; orderNo?: number; onBack: () => void }) {
  const [msgs] = useData(() => getStudioMessages(buyer), [buyer]);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<{ file: File; preview?: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const lastId = msgs?.at(-1)?.id;
  useEffect(() => { void markStudioThreadRead(buyer); }, [buyer, lastId]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastId]);
  useEffect(() => { const p = draft?.preview; if (p) return () => URL.revokeObjectURL(p); }, [draft]);
  if (!msgs) return <Loading />;
  async function send() {
    if (sending || (!text.trim() && !draft)) return;
    setSending(true); setError('');
    try {
      await replyAsMaker(text, buyer, liveChat ? draft?.file : undefined);
      setText(''); setDraft(null);
    } catch (e) { setError(e instanceof Error && /upload|wait a minute/i.test(e.message) ? e.message : 'Message could not be sent. Try again.'); }
    finally { setSending(false); }
  }
  let lastDay = '';
  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <div className={v.top}>
          <button type="button" className={v.backLink} onClick={onBack} aria-label="Back to messages"><Icon name="back" size={20} /> Messages</button>
          <span className={v.title}>{name}{orderNo ? ` · #${orderNo}` : ''}</span><span />
        </div>
        <div className={m.thread} aria-live="polite">
          {msgs.map((x) => {
            const day = shortDate(x.at); const show = day !== lastDay; lastDay = day;
            return (
              <div key={x.id} style={{ display: 'contents' }}>
                {show ? <span className={m.day}>{day === shortDate(new Date().toISOString()) ? 'Today' : day}</span> : null}
                <div className={`${m.bub} ${x.fromMe ? m.them : m.me}`}>
                  {x.imageUrl ? <Img src={x.imageUrl} alt={x.fromMe ? `Photo from ${name}` : 'Photo you sent'} /> : null}
                  <ChatDocument message={x} />
                  {x.text ? <span>{x.text}</span> : null}
                  <time>{clock(x.at)}</time>
                </div>
              </div>
            );
          })}
          <div ref={end} />
        </div>
        {draft ? (
          <div className={m.draft}>
            {draft.preview ? <Img src={draft.preview} alt="Photo preview" /> : null}
            <span title={draft.file.name}>{draft.file.name}</span>
            <button type="button" className="ic" aria-label="Remove attachment" disabled={sending} onClick={() => { setDraft(null); setError(''); }}><Close size={18} /></button>
          </div>
        ) : null}
        {error ? <div role="alert" className={m.error}>{error}</div> : null}
        <form className={m.compose} onSubmit={(e) => { e.preventDefault(); void send(); }}>
          {liveChat ? <>
            <button type="button" className="ic" aria-label={draft ? 'Replace attachment' : 'Add a photo or file'} title="Photo, PDF or text file" disabled={sending} onClick={() => file.current?.click()}><Icon name="plus" size={20} /></button>
            <input ref={file} type="file" accept={CHAT_ACCEPT} hidden onChange={(e) => {
              const f = e.currentTarget.files?.[0];
              if (f) { const problem = fileProblem(f); if (!problem) setDraft({ file: f, preview: f.type.startsWith('image/') ? URL.createObjectURL(f) : undefined }); setError(problem); }
              e.currentTarget.value = '';
            }} />
          </> : null}
          <input type="text" aria-label={`Reply to ${name}`} placeholder={`Reply to ${name}`} value={text} disabled={sending} maxLength={4000} onChange={(e) => setText(e.target.value)} />
          <button type="submit" aria-label="Send" className={`cta ${m.send}`} disabled={sending || (!text.trim() && !draft)}><Send /></button>
        </form>
      </main>
    </>
  );
}

function Request({ r }: { r: CustomRequest }) {
  const [making, setMaking] = useState(false);
  const [title, setTitle] = useState(`${r.kind} for ${r.buyerName}`);
  const [price, setPrice] = useState('');
  const [days, setDays] = useState('14');
  const [desc, setDesc] = useState(r.text);
  const [img, setImg] = useState<string>();
  const file = useRef<HTMLInputElement>(null);
  const label = { sent: 'New', replied: 'Replied', agreed: 'Listing sent', declined: 'Declined' }[r.status];
  return (
    <div className={v.card}>
      <div className="row between"><span className="fw600">{r.buyerName} · {r.kind}</span><span className="m t-meta">{shortDate(r.createdAt)} · {label}</span></div>
      <span className="t-small lh-15">“{r.text}”</span>
      <span className="m t-small">Budget {BUDGET_LABEL[r.budget]} · {r.when === 'by_date' ? `by ${r.date}` : 'no rush'}</span>
      {r.photos.length ? <div className="row gap-8">{r.photos.map((u, i) => <Img className="ph ph-56" small key={i} src={u} alt="" />)}</div> : null}
      {r.status === 'agreed' && r.listingId ? <Link href={`/p/${r.listingId}`} className="sec gs">See the private listing</Link> : null}
      {r.status !== 'agreed' && r.status !== 'declined' && !making ? (
        <div className="row gap-8">
          <button type="button" className="sec gs grow" onClick={async () => { await declineRequest(r.id); toast('Declined kindly'); }}>Decline</button>
          <button type="button" className="cta grow" onClick={() => setMaking(true)}>Send private listing</button>
        </div>
      ) : null}
      {making ? (
        <form className="u-stack" style={{ gap: 10 }} onSubmit={async (e) => {
          e.preventDefault(); if (!euros(price)) { toast('Add a price'); return; }
          await sendPrivateListing(r.id, { title, priceCents: euros(price), shipsWithinDays: parseInt(days, 10) || 14, description: desc, imageUrl: img });
          toast(`Sent to ${r.buyerName}. Only ${r.buyerName} can see it.`); setMaking(false);
        }}>
          <span className="m t-small">Agree on the details in chat first. {r.buyerName} sees this listing in your conversation and can buy it. Nobody else can.</span>
          <label className="fld"><span className="lbl">Name</span><input className="inp" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
          <div className={s.two}>
            <label className="fld"><span className="lbl">Price (€)</span><input className="inp" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="160" /></label>
            <label className="fld"><span className="lbl">Ready in (days)</span><input className="inp" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, ''))} /></label>
          </div>
          <label className="fld"><span className="lbl">What you’ll make</span><textarea className="inp" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
          <div className="row gap-8">
            {img ? <Img className="ph ph-56" small src={img} alt="" /> : null}
            <button type="button" className="sec gs" onClick={() => file.current?.click()}>{img ? 'Change sketch' : 'Add a sketch or photo'}</button>
            <input ref={file} type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) setImg(await uploadImage(f)); e.target.value = ''; }} />
          </div>
          <div className="row gap-8"><button type="button" className="sec" onClick={() => setMaking(false)}>Cancel</button><button type="submit" className="cta grow">Send listing{euros(price) ? ` · ${formatEUR(euros(price))}` : ''}</button></div>
        </form>
      ) : null}
    </div>
  );
}

function ReviewReply({ r }: { r: Awaited<ReturnType<typeof getStudioReviews>>[number] }) {
  const [text, setText] = useState(r.reply ?? '');
  const [edit, setEdit] = useState(false);
  return (
    <div className={v.card}>
      <div className="row between"><span className="fw600">{r.who}</span><span className="accent" aria-label={`${r.rating} of 5`}>{'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}</span></div>
      <span className="t-small lh-15">{r.text || <span className="m">No text, just stars.</span>}</span>
      <span className="m t-meta">Bought {r.productTitle} · {shortDate(r.createdAt)}</span>
      {r.reply && !edit ? <div className={`gs ${'u-note'}`}><span className="m t-meta">Your reply</span><br />{r.reply} <button type="button" className="link m t-meta" onClick={() => setEdit(true)}>Edit</button></div> : (
        <form className="row" onSubmit={async (e) => { e.preventDefault(); await replyToReview(r.id, text); setEdit(false); toast(text.trim() ? 'Reply posted on your profile' : 'Reply removed'); }}>
          <input className="inp" placeholder="Say thank you (shown on your profile)" value={text} onChange={(e) => setText(e.target.value)} aria-label="Reply to review" />
          <button type="submit" className="cta">{r.reply ? 'Save' : 'Reply'}</button>
        </form>
      )}
    </div>
  );
}
