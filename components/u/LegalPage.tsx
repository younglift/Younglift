import Link from 'next/link';
import { BackButton } from './Bits';
import { LEGAL_UPDATED, type Lang, type Section } from '@/lib/legal';
import s from './legal.module.css';

/** C4 legal page (Privacy, Terms, About): plain readable text on one glass card, EN / LT switch. */
export default function LegalPage({ lang, path, doc }: { lang: Lang; path: string; doc: { title: string; lead: string; sections: Section[] } }) {
  return (
    <main className="u-page narrow has-bar" lang={lang}>
      <div className="row between">
        <BackButton href="/" />
        <nav className="row gap-8" aria-label="Language">
          <Link href={path} className={`chip ${s.lang}`} aria-current={lang === 'en' ? 'true' : undefined}>EN</Link>
          <Link href={`${path}?lang=lt`} className={`chip ${s.lang}`} aria-current={lang === 'lt' ? 'true' : undefined}>LT</Link>
        </nav>
      </div>
      <header className="u-stack gap-8">
        <h1 className="hand m0 t-28">{doc.title}</h1>
        <p className="m t-small m0">{lang === 'lt' ? 'Atnaujinta' : 'Updated'} {LEGAL_UPDATED[lang]}</p>
      </header>
      <article className={`g u-card ${s.doc}`}>
        <p className={s.lead}>{doc.lead}</p>
        {doc.sections.map((sec) => (
          <section key={sec.h}>
            <h2>{sec.h}</h2>
            {sec.p.map((x, i) => Array.isArray(x)
              ? <ul key={i}>{x.map((li) => <li key={li}>{li}</li>)}</ul>
              : <p key={i}>{x}</p>)}
          </section>
        ))}
      </article>
      <p className="m t-small">
        {path === '/privacy'
          ? <Link className="link" href={lang === 'lt' ? '/terms?lang=lt' : '/terms'}>{lang === 'lt' ? 'Naudojimosi taisyklės' : 'Terms'}</Link>
          : <Link className="link" href={lang === 'lt' ? '/privacy?lang=lt' : '/privacy'}>{lang === 'lt' ? 'Privatumo politika' : 'Privacy policy'}</Link>}
      </p>
    </main>
  );
}
