'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getMyMaker } from '@/lib/data';
import { useData } from '@/lib/useData';
import Icon from '@/components/u/Icon';
import Img from '@/components/u/Img';
import v from '@/components/u/v2.module.css';

/** Studio v2 · 1 Open your shop (Matas 2026-12-08, studio-v2/01). One screen, then the 3 steps. */
export default function OpenYourShop() {
  const router = useRouter();
  const [me] = useData(getMyMaker);
  return (
    <>
      <div className={v.bg} />
      <main className={v.page}>
        <div className={v.hero}>
          <Img src="/img/mara-wheel.jpg" alt="A maker at her pottery wheel" eager />
          <div className={v.heroShade} />
          <button type="button" className={`ic gs ${v.close}`} aria-label="Close" onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}><Icon name="close" /></button>
          <div className={v.heroText}>
            <h1 className={v.big}>Open your shop</h1>
            <p className={v.hint}>Show what you make to people who care who made it.</p>
          </div>
        </div>
        <ul className={v.checks}>
          <li><span><Icon name="check" /></span><span>No seller fees. What you sell is yours.</span></li>
          <li><span><Icon name="check" /></span><span>Your page, your video, your story.</span></li>
          <li><span><Icon name="check" /></span><span>Only things you make yourself.</span></li>
        </ul>
      </main>
      <div className={v.foot}>
        {me ? <Link href="/studio" className={`cta ${v.cta}`}>Open your studio</Link> : <Link href="/sell/apply" className={`cta ${v.cta}`}>Start · 2 minutes</Link>}
      </div>
    </>
  );
}
