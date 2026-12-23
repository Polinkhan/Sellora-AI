import type { Language } from '@sellora/shared';
import type { ReactNode } from 'react';
import { COPY, signupUrl, sitePath } from '@/lib/site/copy';

export const startButton = 'inline-flex h-12 items-center justify-center rounded-xl bg-brand px-6 font-semibold text-white hover:bg-brand-dark';

/** Header and footer of the public website. `path` is the English path of the page, for the language switch. */
export function SiteFrame({ lang, path, children }: { lang: Language; path: string; children: ReactNode }) {
  const t = COPY[lang];
  const other: Language = lang === 'bn' ? 'en' : 'bn';
  const links = [
    { href: sitePath(lang, '/pricing'), text: t.nav.pricing },
    { href: sitePath(lang, '/help'), text: t.nav.help },
  ];
  return (
    <div lang={lang} className="flex min-h-screen flex-col bg-white text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href={sitePath(lang)} className="text-xl font-bold tracking-tight">Sellora AI</a>
          <nav aria-label={t.nav.menu} className="flex items-center gap-5 text-sm font-semibold sm:gap-7">
            {links.map((l) => <a key={l.href} href={l.href} className="hidden h-11 items-center hover:text-brand sm:flex">{l.text}</a>)}
            <a href={sitePath(other, path)} lang={other} hrefLang={other} className="flex h-11 items-center hover:text-brand">{t.other}</a>
            <a href={signupUrl(lang)} className="flex h-11 items-center hover:text-brand">{t.nav.signIn}</a>
            <a href={signupUrl(lang)} className="hidden h-11 items-center rounded-xl bg-brand px-4 text-white hover:bg-brand-dark md:flex">{t.nav.start}</a>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line text-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-baseline justify-between gap-x-10 gap-y-4 px-4 py-8 sm:px-6">
          <p className="text-slate">{t.footer}</p>
          <nav aria-label={t.legal.terms} className="flex flex-wrap gap-x-6 font-semibold">
            {[...links, { href: sitePath(lang, '/terms'), text: t.legal.terms }, { href: sitePath(lang, '/privacy'), text: t.legal.privacy }].map((l) => (
              <a key={l.href} href={l.href} className="flex h-11 items-center hover:text-brand">{l.text}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function Questions({ items }: { items: string[][] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([question, answer]) => (
        <details key={question} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 text-lg font-semibold [&::-webkit-details-marker]:hidden">
            {question}
            <span aria-hidden className="text-2xl font-normal text-muted transition-transform group-open:rotate-45 motion-reduce:transition-none">+</span>
          </summary>
          <p className="max-w-[65ch] pb-6 pr-8 leading-relaxed text-slate">{answer}</p>
        </details>
      ))}
    </div>
  );
}
