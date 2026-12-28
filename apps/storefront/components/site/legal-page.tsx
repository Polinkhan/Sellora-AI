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
      <article className={`${wrap} pb-20 sm:pb-28 [&>*]:max-w-[44rem]`}>
        <p className="text-[21px] leading-[1.55] tracking-[-0.015em]">{doc.intro}</p>
        {doc.parts.map(([heading, text]) => (
          <section key={heading} className="mt-14">
            <h2 className="text-[1.6rem] font-semibold leading-[1.25] tracking-[-0.03em]">{heading}</h2>
            {text.map((p) => <p key={p} className="mt-3 text-[17px] leading-[1.65] text-slate lang-bn:leading-[1.8]">{p}</p>)}
          </section>
        ))}
        <Contact lang={lang} />
      </article>
    </SiteFrame>
  );
}
