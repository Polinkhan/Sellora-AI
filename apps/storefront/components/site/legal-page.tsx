import type { Language } from '@sellora/shared';
import { COPY } from '@/lib/site/copy';
import { LEGAL_DATE, type TERMS } from '@/lib/site/legal';
import { Contact } from './contact';
import { SiteFrame } from './frame';

export function LegalPage({ lang, path, title, doc }: { lang: Language; path: string; title: string; doc: (typeof TERMS)['en'] }) {
  const t = COPY[lang];
  const date = new Date(LEGAL_DATE).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <SiteFrame lang={lang} path={path}>
      <article className="mx-auto max-w-[44rem] px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-4xl font-bold tracking-tight">{title}</h1>
        <p className="mt-3 text-sm text-slate">{t.legal.updated} {date}</p>
        <p className="mt-6 text-lg leading-relaxed">{doc.intro}</p>
        {doc.parts.map(([heading, text]) => (
          <section key={heading} className="mt-10">
            <h2 className="text-xl font-bold">{heading}</h2>
            {text.map((p) => <p key={p} className="mt-2 leading-relaxed text-slate">{p}</p>)}
          </section>
        ))}
        <Contact lang={lang} />
      </article>
    </SiteFrame>
  );
}
