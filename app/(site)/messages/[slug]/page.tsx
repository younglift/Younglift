'use client';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { chatSuggestions } from '@/lib/chatSuggestions';
import { chatClosedReason, getChatOwner, getMaker, getMessages, getProduct, isActive, liveChat, markThreadRead, replyLine, sendMessage, uploadImage } from '@/lib/data';
import { clock, formatEUR, shortDate } from '@/lib/format';
import { useData } from '@/lib/useData';
import { BackButton } from '@/components/u/Bits';
import ChatDocument from '@/components/u/ChatDocument';
import { CHAT_ACCEPT, fileProblem, readDocument } from '@/lib/chatFiles';
import { Plus, Close, Send } from '@/components/u/Icons';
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
    return { maker, messages, piece, closed: await chatClosedReason(maker.id) };
  }, [slug, pieceId]);
  const m = thread?.maker;
  const msgs = thread?.messages;
  const piece = thread?.piece;
  const closed = thread?.closed;
  const [text, setText] = useState('');
  const [draft, setDraft] = useState<{ file: File; preview?: string } | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const historyRef = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const questions = useMemo(() => m && msgs ? chatSuggestions(m, msgs, piece?.category) : [], [m, msgs, piece?.category]);
  useEffect(() => {
    const preview = draft?.preview;
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [draft]);
  const latestId = msgs?.at(-1)?.id;
  useEffect(() => { if (m?.id) markThreadRead(m.id); }, [m?.id, latestId]);
  useEffect(() => {
    if (historyRef.current) historyRef.current.scrollTop = 0;
  }, [msgs?.length]);
  if (thread === null) return <main className="u-page"><Wash /><span className="hand">Maker not found</span><Link href="/messages" className="cta">Messages</Link></main>;
  if (!m || !msgs) return <Loading />;
  async function send(question?: string) {
    const owner = getChatOwner();
    const body = question ?? text;
    const attachment = question ? null : draft?.file;
    if (!m || !msgs || sending || (!body.trim() && !attachment)) return;
    setSending(true);
    setError('');
    try {
      if (liveChat) {
        // Live site: the file goes straight to the thread's private folder (never to the public photo bucket).
        await sendMessage(m.id, body, msgs.length ? undefined : piece?.id, undefined, undefined, owner, attachment ?? undefined);
        if (!question) { setText(''); setDraft(null); }
        return;
      }
      let document;
      if (attachment && !draft?.preview) {
        try { document = { fileName: attachment.name, fileUrl: await readDocument(attachment) }; }
        catch { setError('Could not read this file. Try another PDF or text file.'); return; }
      }
      const image = attachment && draft?.preview ? await uploadImage(attachment) : undefined;
      if (attachment && !document && (!image || image.startsWith('blob:'))) {
        setError(PHOTO_ERROR);
        return;
      }
      await sendMessage(m.id, body, msgs.length ? undefined : piece?.id, image, document, owner);
      if (!question) {
        setText('');
        setDraft(null);
      }
    } catch (err) {
      setError(err instanceof DOMException && err.name === 'QuotaExceededError'
        ? 'Browser storage is full. Free up space or choose a smaller file.'
        : liveChat && err instanceof Error && /shop|wait a minute|upload|sign in/i.test(err.message) ? err.message
        : 'Message could not be sent. Try again.');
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
                    <div className={`${s.b} ${x.fromMe ? s.mine : `gs ${s.theirs}`}`}>{x.imageUrl ? <Img src={x.imageUrl} alt={x.fromMe ? "Photo you sent" : `Photo from ${m.name}`} /> : null}{x.fileUrl && <ChatDocument message={x} />}{x.text ? <span>{x.text}</span> : null}{x.listingId ? <Listing id={x.listingId} /> : null}<time>{clock(x.at)}</time></div>
                  </div>
                );
              })}
            </div>
          </div>
          {closed ? (
            <div className={`g ${s.compose}`} role="note" style={{ padding: '12px 16px' }}>
              <span className="m t-small">{closed === 'own' ? 'This is your shop. Buyers’ messages arrive in Studio.' : `${m.name}’s is an example shop, so messages are off. Real makers answer here.`}</span>
              {closed === 'own' ? <Link href="/studio/messages" className="sec gs" style={{ marginLeft: 'auto' }}>Studio</Link> : null}
            </div>
          ) : null}
          {!closed && questions.length > 0 && (
            <div className={s.quick}>
              {questions.map(q => (
                <button key={q} type="button" className="gs" disabled={sending || !!draft} onClick={() => send(q)}>{q}</button>
              ))}
            </div>
          )}
          {!closed && draft && (
            <div className={s.attachment}>
              {draft.preview && error !== PHOTO_ERROR && (
                <Img key={draft.preview} className={s.preview} src={draft.preview} alt="Photo preview" onError={() => setError(PHOTO_ERROR)} />
              )}
              <span className={s.last} title={draft.file.name}>{draft.file.name}</span>
              <button type="button" className="ic" aria-label={draft.preview ? 'Remove photo' : 'Remove file'} disabled={sending} onClick={() => { setDraft(null); setError(''); }}><Close size={18} /></button>
            </div>
          )}
          {error && <div role="alert" className={s.attachment}>{error}</div>}
          {!closed && <form className={`g ${s.compose}`} onSubmit={(e) => { e.preventDefault(); send(); }}>
            <button type="button" className="ic" aria-label={draft ? 'Replace attachment' : 'Add a photo or file'} title="Photo, PDF or text file" disabled={sending} onClick={() => file.current?.click()}><Plus size={20} /></button>
            <input ref={file} type="file" accept={CHAT_ACCEPT} hidden disabled={sending} onChange={(e) => {
              const selected = e.currentTarget.files?.[0];
              if (selected) {
                const problem = fileProblem(selected);
                if (!problem) setDraft({ file: selected, preview: selected.type.startsWith('image/') ? URL.createObjectURL(selected) : undefined });
                setError(problem);
              }
              e.currentTarget.value = '';
            }} />
            <input aria-label={`Message ${m.name}`} placeholder={`Message ${m.name}`} maxLength={4000} value={text} disabled={sending} onChange={(e) => setText(e.target.value)} />
            <button type="submit" aria-label="Send" className={`cta ${s.send}`} disabled={sending || (!text.trim() && !draft)}><Send /></button>
          </form>}
        </div>
      </div>
    </>
  );
}
export default function ChatPage() {
  const { slug } = useParams<{ slug: string }>();
  return <Suspense fallback={<Loading />}><Chat key={slug} slug={slug} /></Suspense>;
}
