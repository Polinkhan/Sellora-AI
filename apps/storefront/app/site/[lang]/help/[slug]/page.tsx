import type { Language } from '@sellora/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Contact } from '@/components/site/contact';
import { SiteFrame } from '@/components/site/frame';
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
    <SiteFrame lang={lang} path={`/help/${slug}`}>
      <article className="mx-auto max-w-[44rem] px-4 py-10 sm:px-6 sm:py-14">
        <a href={sitePath(lang, '/help')} className="flex h-11 items-center font-semibold text-brand hover:underline">{t.back}</a>
        <h1 className="mt-3 text-balance text-4xl font-bold tracking-tight">{article[lang].q}</h1>
        <div className="mt-8 flex flex-col gap-6 text-lg leading-relaxed">
          {article[lang].a.map((block, i) =>
            typeof block === 'string' ? (
              <p key={i}>{block}</p>
            ) : (
              <ol key={i} className="flex flex-col gap-3">
                {block.map((step, n) => (
                  <li key={step} className="grid grid-cols-[2rem_1fr]"><span className="font-bold tabular-nums text-brand">{(n + 1).toLocaleString(lang === 'bn' ? 'bn-BD' : 'en')}</span><span>{step}</span></li>
                ))}
              </ol>
            ),
          )}
        </div>
        <section className="mt-14 border-t border-line pt-8">
          <h2 className="text-xl font-bold">{t.more}</h2>
          <ul className="mt-2">
            {more.map((a) => <li key={a.slug}><a href={sitePath(lang, `/help/${a.slug}`)} className="flex min-h-11 items-center py-1.5 text-brand hover:underline">{a[lang].q}</a></li>)}
          </ul>
        </section>
        <Contact lang={lang} />
      </article>
    </SiteFrame>
  );
}
