import type { Language } from '@sellora/shared';
import type { Metadata } from 'next';
import { Contact } from '@/components/site/contact';
import { SiteFrame } from '@/components/site/frame';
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
    <SiteFrame lang={lang} path="/help">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{t.title}</h1>
        <p className="mt-4 text-lg text-slate">{t.text}</p>
        <div className="mt-10 divide-y divide-line border-y border-line">
          {Object.entries(GROUPS).map(([id, name]) => (
            <section key={id} className="grid gap-x-8 gap-y-2 py-7 md:grid-cols-[16rem_1fr]">
              <h2 className="text-lg font-bold md:pt-2">{name[lang]}</h2>
              <ul>
                {ARTICLES.filter((a) => a.group === id).map((a) => (
                  <li key={a.slug}><a href={sitePath(lang, `/help/${a.slug}`)} className="flex min-h-11 items-center py-1.5 text-lg text-brand hover:underline">{a[lang].q}</a></li>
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
