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
      <div className={`${wrap} pb-20 pt-6 sm:pb-28`}>
        <div className="divide-y divide-line">
          {Object.entries(GROUPS).map(([id, name]) => (
            <section key={id} className="grid gap-x-10 gap-y-4 py-10 md:grid-cols-[16rem_1fr]">
              <h2 className="text-xl font-semibold tracking-tight md:pt-3">{name[lang]}</h2>
              <ul className="grid gap-x-3 sm:grid-cols-2">
                {ARTICLES.filter((a) => a.group === id).map((a) => (
                  <li key={a.slug}><a href={sitePath(lang, `/help/${a.slug}`)} className="group -mx-3 flex min-h-13 items-center justify-between gap-3 rounded-xl px-3 py-2 text-[17px] font-medium transition-colors hover:bg-brand-tint hover:text-brand sm:mx-0">{a[lang].q}<ChevronRight aria-hidden size={18} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" /></a></li>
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
