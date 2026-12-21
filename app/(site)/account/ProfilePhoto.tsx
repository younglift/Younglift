'use client';
import { createPortal } from 'react-dom';
import { useRef, useState } from 'react';
import { getProfilePhoto, saveProfilePhoto } from '@/lib/data';
import { MAX_PHOTO_LENGTH } from '@/lib/data/personal';
import { useData } from '@/lib/useData';
import { Camera } from '@/components/u/Icons';
import Img from '@/components/u/Img';
import Sheet from '@/components/u/Sheet';
import ac from './account.module.css';

// Save only the centre crop, never the original or its camera metadata.
async function thumbnail(file: File) {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') throw new Error();
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const w = image.naturalWidth, h = image.naturalHeight, side = Math.min(w, h);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx || !side) throw new Error();
    for (const size of [176, 128, 88]) {
      canvas.width = canvas.height = Math.min(size, side);
      ctx.drawImage(image, (w - side) / 2, (h - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
      const photo = canvas.toDataURL('image/jpeg', 0.78);
      if (photo.length <= MAX_PHOTO_LENGTH) return photo;
    }
    throw new Error();
  } finally { URL.revokeObjectURL(src); }
}

export default function ProfilePhoto({ id, initial }: { id: string; initial: string }) {
  const [photo] = useData(() => getProfilePhoto(id), [id]);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = () => { setDraft(null); setError(''); trigger.current?.focus(); };
  const display = (src?: string) => src ? <Img src={src} alt="Profile photo" className="u-avatar" /> : <span className="hand">{initial}</span>;
  return (
    <>
      <button ref={trigger} className={`gs ${ac.me}`} type="button" aria-label="Change profile photo"
        onClick={() => setDraft(photo ?? '')} disabled={photo === undefined}>
        {display(photo)}
        <span className={`gs ${ac.camera}`}><Camera size={14} /></span>
      </button>
      {draft !== null && createPortal(
        <Sheet title="Profile photo" onClose={close}>
          <div className={`gs ${ac.photoPreview}`}>{display(draft)}</div>
          <input type="file" ref={input} hidden accept="image/*" onChange={async e => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = '';
            if (!file) return;
            setBusy(true); setError('');
            try {
              const next = await thumbnail(file);
              if (input.current === e.target) setDraft(next);
            } catch { if (input.current === e.target) setError('Could not read that photo. Try a different image.'); }
            finally { setBusy(false); }
          }} />
          {error && <span role="alert">{error}</span>}
          <button type="button" autoFocus className="sec gs" disabled={busy} onClick={() => input.current?.click()}>Choose photo</button>
          {draft && <button type="button" className="link" disabled={busy} onClick={() => { setDraft(''); setError(''); }}>Remove photo</button>}
          <button type="button" className="cta" disabled={busy || draft === photo} onClick={async () => {
            setBusy(true);
            try { await saveProfilePhoto(id, draft); close(); }
            catch { setError('Could not save your photo. Try again.'); }
            finally { setBusy(false); }
          }}>Save changes</button>
        </Sheet>, document.body
      )}
    </>
  );
}
