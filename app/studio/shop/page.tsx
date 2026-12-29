'use client';
import Link from 'next/link';
import { CATEGORY_LABEL, getMyMaker, getStudioProducts } from '@/lib/data';
import { formatEUR } from '@/lib/format';
import { useData } from '@/lib/useData';
import Loading from '@/components/u/Loading';
import Img from '@/components/u/Img';
import Icon from '@/components/u/Icon';
import v from '@/components/u/v2.module.css';
import x from './shop.module.css';

/** Studio v2 · 17 Your shop (Matas 2026-12-08): the shop as buyers see it, with Edit, Change video and Preview. */
export default function YourShop() {
  const [me] = useData(getMyMaker);
  const [pieces] = useData(getStudioProducts);
  if (!me || !pieces) return <Loading />;
  const live = pieces.filter((p) => p.status === 'live');
  const drafts = pieces.filter((p) => p.status === 'draft');
  const hero = me.video?.posterUrl ?? me.coverUrl ?? me.portraitUrl;
  return (
    <>
      <div className={v.bg} />
      <main className={`${v.page} ${x.page}`}>
        <div className={x.hero}>
          {hero ? <Img src={hero} alt="" eager className={x.heroImg} /> : null}
          <div className={x.shade} />
          <div className={x.top}>
            <h1 className={x.title}>Your shop</h1>
            <span className={x.topBtns}>
              <Link href={`/m/${me.slug}`} className={x.glassBtn}><Icon name="eye" size={18} />Preview</Link>
              <Link href="/studio/post?kind=video" className={x.glassBtn}><Icon name="pencil" size={16} />{me.video ? 'Change video' : 'Add a video'}</Link>
            </span>
          </div>
        </div>
        <div className={x.who}>
          <Img small src={me.portraitUrl} alt="" className={x.face} />
          <span className="grow flex col minw0"><span className={x.name}>{me.name}</span><span className="m">{me.city} · {CATEGORY_LABEL[me.categories[0]]}</span></span>
          <Link href="/studio/profile" className={x.edit}><Icon name="pencil" size={16} />Edit</Link>
        </div>
        {me.bio ? <p className={x.bio}>{me.bio}</p> : null}
        <div className={x.piecesHead}><h2>Pieces · {live.length}</h2>{drafts.length ? <span className="m">{drafts.length} {drafts.length === 1 ? 'draft' : 'drafts'}</span> : null}</div>
        <div className={x.grid}>
          <Link href="/studio/pieces/new" className={x.newTile}><Icon name="plus" size={28} /><span>New piece</span></Link>
          {[...live, ...drafts].map((p) => (
            <Link key={p.id} href={`/studio/pieces/${p.id}`} className={x.tile} aria-label={`${p.title}, ${formatEUR(p.priceCents)}${p.status === 'draft' ? ', draft' : ''}`}>
              <Img small src={p.images[0]} alt="" className={x.tileImg} />
              <span className={x.price}>{p.status === 'draft' ? 'Draft' : formatEUR(p.priceCents)}</span>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
