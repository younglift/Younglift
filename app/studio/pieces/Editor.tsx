'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { Category, Product } from '@/lib/types';
import { CATEGORY_LABEL, deleteProduct, getMyMaker, uploadImage, upsertProduct } from '@/lib/data';
import { useData } from '@/lib/useData';
import { toast } from '@/components/u/Toast';
import Loading from '@/components/u/Loading';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import v from '@/components/u/v2.module.css';
import e from './editor.module.css';

const CATS: Category[] = ['jewelry', 'ceramics', 'crochet', 'leather', 'prints', 'wood', 'clothing', 'accessories', 'home', 'other'];
const euros = (s: string) => Math.round(parseFloat(s.replace(',', '.').replace(/[^0-9.]/g, '')) * 100) || 0;
type HowMany = 'one' | 'few' | 'order';

/** Studio v2 · 16 New piece / edit piece (Matas 2026-12-08): photos first, name, price, category, how many;
    everything else under "More details". No stickers in v2 (a piece that has one keeps it). */
export default function Editor({ initial }: { initial?: Product }) {
  const router = useRouter();
  const [me] = useData(getMyMaker);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [price, setPrice] = useState(initial ? String(initial.priceCents / 100).replace('.', ',') : '');
  const [category, setCategory] = useState<Category>(initial?.category ?? 'other');
  const [how, setHow] = useState<HowMany>(initial ? (initial.madeToOrder ? 'order' : initial.stock > 1 || initial.madeCount > 1 ? 'few' : 'one') : 'one');
  const [qty, setQty] = useState(String(initial && !initial.madeToOrder && initial.stock > 1 ? initial.stock : 3));
  const [more, setMore] = useState(false);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [materials, setMaterials] = useState(initial?.materials.join(', ') ?? '');
  const [days, setDays] = useState(String(initial?.shipsWithinDays ?? 3));
  const [sizes, setSizes] = useState(initial?.sizes?.options.join(', ') ?? '');
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => { if (!initial && me) setCategory(me.categories[0] ?? 'other'); }, [me, initial]);
  if (!me) return <Loading />;
  const n = how === 'one' ? 1 : how === 'few' ? Math.max(2, parseInt(qty, 10) || 0) : 0;
  const valid = title.trim() && euros(price) > 0 && images.length > 0;
  const back = initial ? '/studio/shop' : '/studio';

  const save = async (status: 'live' | 'draft') => {
    setTried(true);
    if (status === 'live' && !valid) { toast('Add a photo, a name and a price first'); return; }
    setBusy(true);
    try {
      const p = await upsertProduct({
        id: initial?.id, title: title.trim() || 'Untitled piece', priceCents: euros(price), category, description: description.trim(),
        materials: materials.split(',').map((x) => x.trim()).filter(Boolean), images, madeToOrder: how === 'order', stock: n,
        madeCount: how === 'order' ? 0 : Math.max(n, initial && !initial.madeToOrder ? initial.madeCount : n),
        shipsWithinDays: parseInt(days, 10) || 3,
        sizes: sizes.trim() ? { label: initial?.sizes?.label ?? 'Size', options: sizes.split(',').map((x) => x.trim()).filter(Boolean) } : undefined,
        makerSticker: initial?.makerSticker === 'one_of_one' && how !== 'one' ? undefined : initial?.makerSticker,
        batchSize: initial?.batchSize, collabMakerId: initial?.collabMakerId, status,
      });
      toast(status === 'live' ? `${p.title} is live` : 'Draft saved');
      router.push(me.status === 'live' ? '/studio/shop' : '/studio/welcome');
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <div className={v.top}>
          <Link href={back} className={v.backLink}><Icon name="back" size={18} />{initial ? 'Your shop' : 'Home'}</Link>
          <h1 className={v.title}>{initial ? 'Edit piece' : 'New piece'}</h1>
          {initial?.status === 'live'
            ? <Link href={`/p/${initial.id}`} className={e.topAct}>Preview</Link>
            : <button type="button" className={e.topAct} onClick={() => save('draft')} disabled={busy}>Save draft</button>}
        </div>

        <div className={e.photos}>
          {images.map((u, i) => (
            <span key={u.slice(-24) + i} className={e.photo}>
              <button type="button" className={e.photoBtn} aria-label={i ? 'Make this the cover photo' : 'Cover photo'} onClick={() => setImages([u, ...images.filter((_, j) => j !== i)])}>
                <Img small src={u} alt="" className={e.photoImg} />
              </button>
              {i === 0 ? <span className={e.cover}>Cover</span> : null}
              <button type="button" className={e.remove} aria-label="Remove photo" onClick={() => setImages(images.filter((_, j) => j !== i))}><Icon name="close" size={14} /></button>
            </span>
          ))}
          {images.length < 8 ? <button type="button" className={e.addPhoto} aria-label="Add photos" onClick={() => file.current?.click()}><Icon name="camera" size={26} /></button> : null}
          <input ref={file} type="file" accept="image/*" multiple hidden onChange={async (ev) => { const fs = Array.from(ev.target.files ?? []).slice(0, 8 - images.length); ev.target.value = ''; const urls = await Promise.all(fs.map(uploadImage)); setImages((cur) => [...cur, ...urls]); }} />
        </div>
        {tried && !images.length ? <span className={v.error} role="alert">Add at least one photo</span> : <span className={v.hint}>Daylight and a plain background. The first photo is the cover.</span>}

        <label className={v.field}><span className={e.labelRow}><span className={v.label}>Name</span><span className={v.counter} aria-live="polite">{title.length}/20</span></span><input className="inp" value={title} maxLength={20} onChange={(ev) => setTitle(ev.target.value.slice(0, 20))} aria-invalid={tried && !title.trim()} placeholder="Twist vase" /></label>
        <div className={e.two}>
          <label className={v.field}><span className={v.label}>Price (€)</span><input className="inp" inputMode="decimal" value={price} onChange={(ev) => setPrice(ev.target.value)} aria-invalid={tried && euros(price) <= 0} placeholder="74" /></label>
          <label className={v.field}><span className={v.label}>Category</span><select className="inp" value={category} onChange={(ev) => setCategory(ev.target.value as Category)}>{CATS.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select></label>
        </div>

        <div className={v.field} role="group" aria-label="How many?">
          <span className={v.label}>How many?</span>
          <div className={e.seg}>
            {([['one', 'One of a kind'], ['few', 'A few'], ['order', 'Made to order']] as const).map(([k, l]) => (
              <button key={k} type="button" aria-pressed={how === k} onClick={() => setHow(k)}>{l}</button>
            ))}
          </div>
          {how === 'few' ? <label className={e.inline}><span>How many do you have?</span><input className="inp" inputMode="numeric" value={qty} onChange={(ev) => setQty(ev.target.value.replace(/\D/g, ''))} aria-label="How many do you have" /></label> : null}
          {how === 'order' ? <label className={e.inline}><span>Ready within (days)</span><input className="inp" inputMode="numeric" value={days} onChange={(ev) => setDays(ev.target.value.replace(/\D/g, ''))} aria-label="Ready within days" /></label> : null}
        </div>

        <div className={v.card}>
          <button type="button" className={e.moreBtn} aria-expanded={more} onClick={() => setMore(!more)}>
            <b>More details</b><span className="m grow">Description, materials, size, shipping</span><span className={more ? e.chevUp : ''}><Icon name="chevron" size={18} /></span>
          </button>
          {more ? (
            <div className={e.moreBody}>
              <label className={v.field}><span className={v.label}>Description</span><textarea className="inp" rows={3} maxLength={3000} value={description} onChange={(ev) => setDescription(ev.target.value)} placeholder="Size, how it’s made, how to care for it." /></label>
              <label className={v.field}><span className={v.label}>Materials</span><input className="inp" maxLength={300} value={materials} onChange={(ev) => setMaterials(ev.target.value)} placeholder="Stoneware, oat glaze (comma between)" /></label>
              <label className={v.field}><span className={v.label}>Sizes</span><input className="inp" maxLength={200} value={sizes} onChange={(ev) => setSizes(ev.target.value)} placeholder="Only if it has a fit: 52, 54, 56" /></label>
              {how !== 'order' ? <label className={v.field}><span className={v.label}>Ships within (days)</span><input className="inp" inputMode="numeric" value={days} onChange={(ev) => setDays(ev.target.value.replace(/\D/g, ''))} /></label> : null}
            </div>
          ) : null}
        </div>

        {initial ? (
          confirmDel
            ? <div className={`${v.card} ${e.del}`}><span className="grow">Delete {initial.title}? This can’t be undone.</span><button type="button" className="sec" onClick={() => setConfirmDel(false)}>Keep</button><button type="button" className="cta" onClick={async () => { await deleteProduct(initial.id); toast('Piece deleted'); router.push('/studio/shop'); }}>Delete</button></div>
            : <button type="button" className={`link m ${e.delLink}`} onClick={() => setConfirmDel(true)}>Delete this piece</button>
        ) : null}
      </main>
      <div className={v.foot}>
        <button type="button" className={`cta ${v.cta}`} onClick={() => save('live')} disabled={busy}>{initial?.status === 'live' ? 'Save changes' : 'Publish'}</button>
      </div>
    </>
  );
}
