import type { Language } from '@sellora/shared';
import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Contact } from '@/components/site/contact';
import { SiteFrame, Top, wrap } from '@/components/site/frame';
import { COPY, sitePath } from '@/lib/site/copy';
import { ARTICLES } from '@/lib/site/help';
import { siteMeta } from '@/lib/site/meta';

type Props = { params: Promise<{ lang: Language; slug: string }> };
const find = (slug: string) => ARTICLES.find((a) => a.slug === slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const article = find(slug)?.[lang];
  return article ? siteMeta(lang, `/help/${slug}`, article.q, article.a.flat()[0]) : {};
}

export default async function ArticlePage({ params }: Props) {
  const { lang, slug } = await params;
  const article = find(slug);
  if (!article) notFound();
  const t = COPY[lang].help;
  const more = ARTICLES.filter((a) => a.group === article.group && a !== article);
  return (
    <SiteFrame
      lang={lang}
      path={`/help/${slug}`}
      top={<Top title={article[lang].q}><a href={sitePath(lang, '/help')} className="mb-6 flex h-11 w-fit items-center gap-2 text-[17px] text-muted transition-colors hover:text-ink"><ArrowLeft aria-hidden size={18} />{t.back}</a></Top>}
    >
      <article className={`${wrap} pb-20 sm:pb-28`}>
        <div className="flex max-w-[44rem] flex-col gap-7 text-[19px] leading-[1.6] tracking-[-0.012em] lang-bn:leading-[1.8]">
          {article[lang].a.map((block, i) =>
            typeof block === 'string' ? (
              <p key={i}>{block}</p>
            ) : (
              <ol key={i} className="flex flex-col gap-5">
                {block.map((step, n) => (
                  <li key={step} className="grid grid-cols-[2.25rem_1fr] gap-4"><span className="grid size-9 place-items-center rounded-full bg-paper text-[17px] font-medium tabular-nums">{(n + 1).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en')}</span><span className="pt-0.5">{step}</span></li>
                ))}
              </ol>
            ),
          )}
        </div>
        <section className="mt-20 max-w-[44rem]">
          <h2 className="display text-[1.75rem]">{t.more}</h2>
          <ul className="mt-3 divide-y divide-line">
            {more.map((a) => <li key={a.slug}><a href={sitePath(lang, `/help/${a.slug}`)} className="flex min-h-15 items-center py-3 text-[17px] transition-colors hover:text-brand">{a[lang].q}</a></li>)}
          </ul>
        </section>
        <Contact lang={lang} />
      </article>
    </SiteFrame>
  );
}
