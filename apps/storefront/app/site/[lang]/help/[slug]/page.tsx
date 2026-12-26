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
      top={<Top title={article[lang].q}><a href={sitePath(lang, '/help')} className="mb-5 flex h-11 w-fit items-center gap-2 font-medium text-white/75 hover:text-white focus-visible:outline-mint"><ArrowLeft aria-hidden size={18} />{t.back}</a></Top>}
    >
      <article className={`${wrap} py-14 sm:py-20`}>
        <div className="flex max-w-[44rem] flex-col gap-6 text-lg leading-relaxed">
          {article[lang].a.map((block, i) =>
            typeof block === 'string' ? (
              <p key={i}>{block}</p>
            ) : (
              <ol key={i} className="flex flex-col gap-3">
                {block.map((step, n) => (
                  <li key={step} className="grid grid-cols-[2rem_1fr] gap-4"><span className="grid size-8 place-items-center rounded-full bg-brand-tint text-base font-semibold tabular-nums text-brand">{(n + 1).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en')}</span><span className="pt-0.5">{step}</span></li>
                ))}
              </ol>
            ),
          )}
        </div>
        <section className="mt-14 border-t border-line pt-8">
          <h2 className="text-xl font-semibold tracking-tight">{t.more}</h2>
          <ul className="mt-2">
            {more.map((a) => <li key={a.slug}><a href={sitePath(lang, `/help/${a.slug}`)} className="flex min-h-11 items-center py-1.5 text-brand hover:underline">{a[lang].q}</a></li>)}
          </ul>
        </section>
        <Contact lang={lang} />
      </article>
    </SiteFrame>
  );
}
