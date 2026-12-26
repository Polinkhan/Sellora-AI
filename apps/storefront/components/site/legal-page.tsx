import type { Language } from '@sellora/shared';
import { COPY } from '@/lib/site/copy';
import { LEGAL_DATE, type TERMS } from '@/lib/site/legal';
import { Contact } from './contact';
import { SiteFrame, Top, wrap } from './frame';

export function LegalPage({ lang, path, title, doc }: { lang: Language; path: string; title: string; doc: (typeof TERMS)['en'] }) {
  const t = COPY[lang];
  const date = new Date(LEGAL_DATE).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return (
    <SiteFrame lang={lang} path={path} top={<Top title={title} text={`${t.legal.updated} ${date}`} />}>
      <article className={`${wrap} py-14 sm:py-20 [&>*]:max-w-[44rem]`}>
        <p className="text-lg leading-relaxed">{doc.intro}</p>
        {doc.parts.map(([heading, text]) => (
          <section key={heading} className="mt-10">
            <h2 className="text-xl font-semibold tracking-tight">{heading}</h2>
            {text.map((p) => <p key={p} className="mt-2 leading-relaxed text-slate">{p}</p>)}
          </section>
        ))}
        <Contact lang={lang} />
      </article>
    </SiteFrame>
  );
}
