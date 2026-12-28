import type { Language } from '@sellora/shared';
import { ChevronRight } from 'lucide-react';
import type { Metadata } from 'next';
import { Contact } from '@/components/site/contact';
import { SiteFrame, Top, wrap } from '@/components/site/frame';
import { COPY, sitePath } from '@/lib/site/copy';
import { ARTICLES, GROUPS } from '@/lib/site/help';
import { siteMeta } from '@/lib/site/meta';

type Props = { params: Promise<{ lang: Language }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return siteMeta(lang, '/help', COPY[lang].help.title, COPY[lang].help.text);
}

export default async function HelpPage({ params }: Props) {
  const { lang } = await params;
  const t = COPY[lang].help;
  return (
    <SiteFrame lang={lang} path="/help" top={<Top title={t.title} text={t.text} />}>
      <div className={`${wrap} pb-20 sm:pb-28`}>
        <div className="gap-5 lg:columns-2">
          {Object.entries(GROUPS).map(([id, name]) => (
            <section key={id} className="mb-4 break-inside-avoid rounded-[28px] bg-paper p-7 sm:rounded-[36px] sm:p-10">
              <h2 className="display text-[1.75rem] lang-bn:leading-[1.35]">{name[lang]}</h2>
              <ul className="mt-4 divide-y divide-line">
                {ARTICLES.filter((a) => a.group === id).map((a) => (
                  <li key={a.slug}><a href={sitePath(lang, `/help/${a.slug}`)} className="group flex min-h-15 items-center justify-between gap-4 py-3 text-[17px] leading-[1.4] tracking-[-0.01em]">{a[lang].q}<ChevronRight aria-hidden size={18} className="shrink-0 text-muted transition-[translate,color] duration-200 group-hover:translate-x-1 group-hover:text-ink" /></a></li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <Contact lang={lang} />
      </div>
    </SiteFrame>
  );
}
