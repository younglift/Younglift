'use client';
import Link from 'next/link';
import { CATEGORY_LABEL, amIAdmin, approveApplication, getApplications, getShopForReview, rejectApplication, switchToDemoMaker } from '@/lib/data';
import { formatEUR } from '@/lib/format';
import { demoMode } from '@/lib/auth';
import RequireAuth from '@/components/u/RequireAuth';
import { shortDate } from '@/lib/format';
import { useData } from '@/lib/useData';
import { toast } from '@/components/u/Toast';
import Loading from '@/components/u/Loading';
import Wash from '@/components/u/Wash';
import Img from '@/components/u/Img';

/** Admin: review maker applications (approve / reject). Not designed yet; plain on purpose.
    Live site: admins only (profiles.role = admin); the database checks the role again on every approve / reject. */
export default function AdminPage() {
  return <RequireAuth kind="profile" from="Admin"><Admin /></RequireAuth>;
}

function Admin() {
  const [admin] = useData(amIAdmin);
  const [apps] = useData(getApplications);
  if (admin === undefined || (admin && !apps)) return <Loading />;
  if (!admin) return (
    <main className="u-page narrow"><div className="g u-card u-stack"><b>Admins only</b><span className="m">This page is for the Uplift team.</span><Link href="/" className="sec gs">Back to Uplift</Link></div></main>
  );
  if (!apps) return <Loading />;
  const pending = apps.filter((a) => a.status === 'pending');
  const done = apps.filter((a) => a.status !== 'pending');
  return (
    <>
      <Wash src="/img/studio-table.jpg" />
      <main className="u-page narrow">
        <div className="u-head"><span><h1 className="hand">Applications</h1><span className="m sub">{pending.length} waiting · reply within 3 days</span></span></div>
        {pending.map((a) => (
          <article key={a.id} className="g u-card u-stack">
            <div className="row between"><span><b>{a.name}</b> <span className="m">· {[a.city, a.country].filter(Boolean).join(', ')}</span></span><span className="m t-meta">{shortDate(a.createdAt)}</span></div>
            <span className="m t-small">{a.email}{a.link ? ` · ${a.link}` : ''} · {a.categories.map((c) => CATEGORY_LABEL[c]).join(', ')}</span>
            {a.makerId ? <Shop makerId={a.makerId} /> : <div className="snap-x gap-8">{a.photos.map((u, i) => <Img className="ph ph-96" small key={i} src={u} alt="" />)}</div>}
            <p className="m0 t-small lh-15">{a.about}</p>
            <span className="m t-small">{a.makesItself ? '✓ Makes everything they sell' : '✗ Did not confirm making everything they sell'}</span>
            <div className="row gap-8">
              <button type="button" className="sec gs" style={{ flex: 1 }} onClick={async () => { await rejectApplication(a.id); toast(`Rejected ${a.name.split(' ')[0]}`); }}>Reject</button>
              <button type="button" className="cta" style={{ flex: 1 }} onClick={async () => { await approveApplication(a.id); toast(demoMode ? `${a.name.split(' ')[0]} is in. The studio is open (demo: it’s now yours).` : `${a.name.split(' ')[0]} is in. We emailed them a link to set up their studio.`); }}>Approve</button>
            </div>
          </article>
        ))}
        {!pending.length ? <div className="g u-card m">No applications waiting.</div> : null}
        {done.length ? <span className="lbl m">Decided</span> : null}
        {done.map((a) => (
          <div key={a.id} className="gs u-card row between"><span>{a.name} <span className="m">· {a.city}</span></span>
            {a.status === 'approved' ? (demoMode ? <Link className="fw600" href="/studio/welcome">Approved · open studio →</Link> : <span className="m">Approved{a.makerId ? ` · /m/${a.makerId} after Go live` : ''}</span>) : <span className="m">Rejected</span>}</div>
        ))}
        {demoMode ? <div className="gs u-card u-stack t-small">
          <span className="m">Demo: approving makes that maker “you” in Studio. Switch back to Mara’s studio any time.</span>
          <button type="button" className="sec gs" onClick={async () => { await switchToDemoMaker(); toast('Studio is Mara’s again'); }}>Use Mara’s demo studio</button>
        </div> : null}
      </main>
    </>
  );
}

/** Studio v2: the whole shop as it was sent (photo, names, pieces with prices). */
function Shop({ makerId }: { makerId: string }) {
  const [shop] = useData(() => getShopForReview(makerId), [makerId]);
  if (!shop) return null;
  const { maker: m, products } = shop;
  return (
    <div className="u-stack gap-8">
      <div className="row gap-12"><Img small src={m.portraitUrl} alt="" className="u-avatar ph ph-44" /><span className="flex col"><b>{m.studio || m.name}</b><span className="m t-small">{m.name} · {m.city}{m.link ? ` · ${m.link}` : ''}</span></span></div>
      <div className="snap-x gap-8">{products.map((p) => (
        <span key={p.id} className="flex col gap-4"><Img className="ph ph-96" small src={p.images[0]} alt="" /><span className="t-meta">{p.title} · {formatEUR(p.priceCents)}</span></span>
      ))}</div>
    </div>
  );
}
