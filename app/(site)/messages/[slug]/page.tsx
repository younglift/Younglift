'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { chatSuggestions } from '@/lib/chatSuggestions';
import { getMaker, getMessages, getProduct, isActive, markThreadRead, replyLine, sendMessage, uploadImage } from '@/lib/data';
import { clock, formatEUR, shortDate } from '@/lib/format';
import { useData } from '@/lib/useData';
import { BackButton } from '@/components/u/Bits';
import { Camera, Close, Send } from '@/components/u/Icons';
import Loading from '@/components/u/Loading';
import Wash from '@/components/u/Wash';
import Inbox from '../Inbox';
import s from '../messages.module.css';
import Img from '@/components/u/Img';

const PHOTO_ERROR = 'This photo could not be read. Try another image.';

/** Private listing card inside the chat (only this buyer can see it). */
function Listing({ id }: { id: string }) {
  const [d] = useData(() => getProduct(id), [id]);
  if (!d) return null;
  const p = d.product;
  return (
    <Link href={`/p/${p.id}`} className="g" style={{ display: 'flex', gap: 10, alignItems: 'center', borderRadius: 14, padding: 8, marginTop: 4, color: 'var(--u-ink)' }}>
      <Img className="ph ph-52" small src={p.images[0]} alt="" />
      <span className="grow flex col"><span className="ptitle t-small">{p.title}</span><span className="m t-meta">{p.sold ? 'Bought ✓' : `${formatEUR(p.priceCents)} · only for you`}</span></span>
      {!p.sold ? <span className="cta" style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}>View</span> : null}
    </Link>
  );
}

function Chat({ slug }: { slug: string }) {
  const pieceId = useSearchParams().get('piece');
  const [thread] = useData(async () => {
    const maker = await getMaker(slug);
    if (!maker) return null;
    const messages = await getMessages(maker.id);
    const id = pieceId ?? messages.find(y => y.productId)?.productId;
    const piece = id ? (await getProduct(id))?.product : undefined;
    return { maker, messages, piece };
  }, [slug, pieceId]);
  const m = thread?.maker;
  const msgs = thread?.messages;
  const piece = thread?.piece;
  const [text, setText] = useState('');
  const [photo, setPhoto] = useState<{ file: File; preview: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const historyRef = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const questions = useMemo(() => m && msgs ? chatSuggestions(m, msgs, piece?.category) : [], [m, msgs, piece?.category]);
  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.preview);
  }, [photo]);
  const latestId = msgs?.at(-1)?.id;
  useEffect(() => { if (m?.id) markThreadRead(m.id); }, [m?.id, latestId]);
  useEffect(() => {
    if (historyRef.current) historyRef.current.scrollTop = 0;
  }, [msgs?.length]);
  if (thread === null) return <main className="u-page"><Wash /><span className="hand">Maker not found</span><Link href="/messages" className="cta">Messages</Link></main>;
  if (!m || !msgs) return <Loading />;
  async function send(question?: string) {
    const body = question ?? text;
    const attachment = question ? null : photo?.file;
    if (!m || !msgs || sending || (!body.trim() && !attachment)) return;
    setSending(true);
    setError('');
    try {
      const image = attachment ? await uploadImage(attachment) : undefined;
      if (attachment && (!image || image.startsWith('blob:'))) {
        setError(PHOTO_ERROR);
        return;
      }
      await sendMessage(m.id, body, msgs.length ? undefined : piece?.id, image);
      if (!question) {
        setText('');
        setPhoto(null);
      }
    } catch {
      setError('Message could not be sent. Try again.');
    } finally {
      setSending(false);
    }
  }
  const live = isActive(m);
  const reply = replyLine(m);
  let lastDay = '';

  return (
    <>
      <Wash src={piece?.images[0] ?? m.coverUrl} />
      <div className={s.split}>
        <aside className={s.side}><h1 className="hand" style={{ margin: '4px 4px 0', fontSize: 24 }}>Messages</h1><Inbox current={slug} /></aside>
        <div className={`${s.chat}`}>
          <div className={`g ${s.head}`}>
            <span className={`${s.back} flex`}><BackButton href="/messages" label="Back to messages" className="ic" /></span>
            <Link href={`/m/${m.slug}`} aria-label={`${m.name}’s profile`} className={s.avLink}><Img small src={m.portraitUrl} alt="" className="u-avatar" /></Link>
            <span className="grow flex col"><span className="hand t-16">{m.name}</span><span className={`m ${s.status}`}><span className={`${s.dot} ${live ? s.live : ''}`} />{live ? 'Active now' : 'Offline'}</span></span>
            <Link href={`/m/${m.slug}`} className="m tap" style={{ fontSize: 13, padding: '0 6px' }}>Profile</Link>
          </div>
          <div ref={historyRef} className={s.msgs} aria-live="polite">
            <div className={s.thread}>
              {piece ? <Link href={`/p/${piece.id}`} className={`gs ${s.piece}`}><Img small src={piece.images[0]} alt="" /><span>{piece.title} · <b>{formatEUR(piece.priceCents)}</b></span></Link> : null}
              {!msgs.length ? (
                <div className={`g ${s.empty}`}><Img small src={m.portraitUrl} alt="" className="u-avatar" /><span className="hand t-18">Ask {m.name} anything</span>{reply ? <span className="m t-small">{reply}. You’ll get a notification when {m.name} replies.</span> : null}</div>
              ) : null}
              {msgs.map((x) => {
                const day = shortDate(x.at); const show = day !== lastDay; lastDay = day;
                const today = shortDate(new Date().toISOString()) === day;
                return (
                  <div key={x.id} style={{ display: 'contents' }}>
                    {show ? <span className={`m ${s.day}`}>{today ? 'Today' : day}</span> : null}
                    <div className={`${s.b} ${x.fromMe ? s.mine : `gs ${s.theirs}`}`}>{x.imageUrl ? <Img src={x.imageUrl} alt="Photo you sent" /> : null}{x.text ? <span>{x.text}</span> : null}{x.listingId ? <Listing id={x.listingId} /> : null}<time>{clock(x.at)}</time></div>
                  </div>
                );
              })}
            </div>
          </div>
          {questions.length > 0 && (
            <div className={s.quick}>
              {questions.map(q => (
                <button key={q} type="button" className="gs" disabled={sending || !!photo} onClick={() => send(q)}>{q}</button>
              ))}
            </div>
          )}
          {photo && (
            <div className={s.attachment}>
              {error !== PHOTO_ERROR && (
                <Img key={photo.preview} className={s.preview} src={photo.preview} alt="Photo preview" onError={() => setError(PHOTO_ERROR)} />
              )}
              <span className={s.last} title={photo.file.name}>{photo.file.name}</span>
              <button type="button" className="ic" aria-label="Remove photo" disabled={sending} onClick={() => { setPhoto(null); setError(''); }}><Close size={18} /></button>
            </div>
          )}
          {error && <div role="alert" className={s.attachment}>{error}</div>}
          <form className={`g ${s.compose}`} onSubmit={(e) => { e.preventDefault(); send(); }}>
            <button type="button" className="ic" aria-label={photo ? 'Replace photo' : 'Add a photo'} disabled={sending} onClick={() => file.current?.click()}><Camera size={20} /></button>
            <input ref={file} type="file" accept="image/*" hidden disabled={sending} onChange={(e) => {
              const selected = e.currentTarget.files?.[0];
              if (selected) {
                setPhoto({ file: selected, preview: URL.createObjectURL(selected) });
                setError('');
              }
              e.currentTarget.value = '';
            }} />
            <input aria-label={`Message ${m.name}`} placeholder={`Message ${m.name}`} value={text} disabled={sending} onChange={(e) => setText(e.target.value)} />
            <button type="submit" aria-label="Send" className={`cta ${s.send}`} disabled={sending || (!text.trim() && !photo)}><Send /></button>
          </form>
        </div>
      </div>
    </>
  );
}
export default function ChatPage() {
  const { slug } = useParams<{ slug: string }>();
  return <Suspense fallback={<Loading />}><Chat key={slug} slug={slug} /></Suspense>;
}
