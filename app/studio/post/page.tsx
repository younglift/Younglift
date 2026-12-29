'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useRef, useState } from 'react';
import type { PostKind } from '@/lib/types';
import { createPost, getMyMaker, getStudioProducts, uploadImage } from '@/lib/data';
import { useData } from '@/lib/useData';
import { toast } from '@/components/u/Toast';
import Loading from '@/components/u/Loading';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import v from '@/components/u/v2.module.css';
import p from './post.module.css';

const TITLE: Record<PostKind, string> = { video: 'Video', in_progress: 'In progress', journal: 'Journal' };

export default function PostPage() { return <Suspense fallback={<Loading />}><Post /></Suspense>; }

/** Studio v2 · 18 Video (Matas 2026-12-08), and the same screen for In progress and Journal (from the ＋ sheet). */
function Post() {
  const router = useRouter();
  const q = useSearchParams();
  const kind: PostKind = q.get('kind') === 'journal' ? 'journal' : q.get('kind') === 'in_progress' ? 'in_progress' : 'video';
  const [me] = useData(getMyMaker);
  const [pieces] = useData(getStudioProducts);
  const [img, setImg] = useState<string>();
  const [caption, setCaption] = useState('');
  const [ids, setIds] = useState<string[]>([]);
  const [first, setFirst] = useState(true);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  if (!me || !pieces) return <Loading />;
  const live = pieces.filter((x) => x.status === 'live');
  const pick = (id: string) => setIds(kind === 'in_progress' ? [id] : ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const ok = caption.trim() && (kind !== 'video' || img) && (kind !== 'in_progress' || ids.length === 1);
  const post = async () => {
    if (!ok) { toast(kind === 'video' ? 'Add a video and a caption' : kind === 'in_progress' ? 'Pick the piece and write a line' : 'Write something first'); return; }
    setBusy(true);
    try {
      await createPost({ kind, caption: caption.trim(), imageUrl: img, seconds: kind === 'video' ? 30 : undefined, productIds: ids, showAsStory: kind === 'video' && first });
      toast(kind === 'in_progress' ? 'Posted · “In progress” is on that piece now' : kind === 'video' && first ? 'Posted · it’s first in your shop now' : 'Posted');
      router.push(me.status === 'live' ? '/studio' : '/studio/welcome');
    } finally { setBusy(false); }
  };
  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <div className={v.top}>
          <Link href="/studio" className={v.backLink}><Icon name="back" size={18} />Home</Link>
          <h1 className={v.title}>{TITLE[kind]}</h1>
          <button type="button" className={p.postBtn} onClick={post} disabled={busy}>Post</button>
        </div>

        <div className={`${p.media} ${kind === 'video' ? p.tall : ''}`}>
          {img ? <Img src={img} alt="Preview" className={p.mediaImg} /> : (
            <button type="button" className={p.pickMedia} onClick={() => file.current?.click()}>
              <Icon name={kind === 'video' ? 'video' : 'camera'} size={28} />
              <span>{kind === 'video' ? 'Add a video · 15–60 s of you at work' : 'Add a photo (optional)'}</span>
            </button>
          )}
          {img ? <button type="button" className={p.replace} onClick={() => file.current?.click()}>Replace</button> : null}
          {img && kind === 'video' && caption ? <p className={p.cap}>{caption}</p> : null}
          <input ref={file} type="file" accept={kind === 'video' ? 'image/*,video/*' : 'image/*'} hidden onChange={async (ev) => { const f = ev.target.files?.[0]; ev.target.value = ''; if (f) setImg(f.type.startsWith('video') ? me.portraitUrl : await uploadImage(f)); }} />
        </div>
        {kind === 'video' ? <span className={v.hint}>For now a video is shown by its cover photo. Real video playback comes later.</span> : null}

        <label className={v.field}><span className={v.label}>{kind === 'in_progress' ? 'What are you making?' : kind === 'journal' ? 'Your words' : 'Caption'}</span>
          <textarea className="inp" rows={kind === 'journal' ? 5 : 2} maxLength={2000} value={caption} onChange={(ev) => setCaption(ev.target.value)}
            placeholder={kind === 'in_progress' ? 'Pouring six new candle cups this week.' : kind === 'journal' ? 'What happened in the studio this week?' : 'Every plate gets two coats of glaze, and no two speckle the same.'} /></label>

        {live.length ? (
          <div className={v.field}>
            <span className={v.label}>{kind === 'in_progress' ? 'Which piece?' : kind === 'video' ? 'Pieces in this video' : 'Pieces in this post'}</span>
            <div className={p.chips}>
              {live.map((x) => (
                <button key={x.id} type="button" className={p.chip} aria-pressed={ids.includes(x.id)} onClick={() => pick(x.id)}>
                  <Img small src={x.images[0]} alt="" className={p.chipImg} /><span>{x.title}</span>
                </button>
              ))}
            </div>
            {kind === 'in_progress' ? <span className={v.hint}>It shows “In progress” on that piece for 30 days.</span> : null}
          </div>
        ) : null}

        {kind === 'video' ? (
          <div className={p.toggle}>
            <span className={p.toggleIc}><Icon name="eye" size={20} /></span>
            <span className="grow flex col gap-4"><span className={p.toggleT}>Show first in my shop</span><span className="m">Replaces the video at the top of your shop. Off: it only goes to your followers.</span></span>
            <button type="button" role="switch" aria-checked={first} aria-label="Show first in my shop" className="tg" onClick={() => setFirst(!first)}><i /></button>
          </div>
        ) : null}
      </main>
    </>
  );
}
