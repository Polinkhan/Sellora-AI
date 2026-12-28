import type { Language } from '@sellora/shared';
import { Wordmark } from '@sellora/ui';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { COPY, signupUrl, sitePath } from '@/lib/site/copy';

export const wrap = 'mx-auto w-full max-w-[1180px] px-5 sm:px-8';
export const heading = 'display whitespace-pre-line text-[2.35rem] leading-[1.06] sm:text-[3.5rem] sm:leading-[1.04] lang-bn:leading-[1.3]';
export const lead = 'text-pretty text-[1.125rem] leading-[1.55] tracking-[-0.012em] text-muted sm:text-[1.3125rem] sm:leading-[1.5] lang-bn:leading-[1.7]';
export const mainButton = 'inline-flex h-13 items-center justify-center rounded-full bg-brand px-5 sm:px-7 text-[17px] font-medium tracking-[-0.01em] text-on-brand transition-[background-color,scale] duration-200 hover:bg-brand-dark active:scale-[0.97]';
export const quietButton = 'inline-flex h-13 items-center justify-center rounded-full bg-field px-5 sm:px-7 text-[17px] font-medium tracking-[-0.01em] text-ink transition-[background-color,scale] duration-200 hover:bg-field-strong active:scale-[0.97]';

/** Header and footer of the public website. `path` is the English path of the page, for the language switch. */
export function SiteFrame({ lang, path, top, children }: { lang: Language; path: string; top?: ReactNode; children: ReactNode }) {
  const t = COPY[lang];
  const other: Language = lang === 'bn' ? 'en' : 'bn';
  const links = [
    { href: sitePath(lang, '/pricing'), text: t.nav.pricing },
    { href: sitePath(lang, '/help'), text: t.nav.help },
  ];
  const link = 'h-11 items-center text-slate transition-colors hover:text-ink';
  return (
    <div lang={lang} className="flex min-h-screen flex-col bg-white text-ink">
      <header className="glass sticky top-0 z-40">
        <div className={`${wrap} flex h-14 items-center justify-between gap-4`}>
          <a href={sitePath(lang)} className="flex h-11 items-center"><Wordmark size={27} /></a>
          <nav aria-label={t.nav.menu} className="flex items-center gap-4 text-[15px] sm:gap-7">
            {links.map((l) => <a key={l.href} href={l.href} aria-current={path === l.href.replace(/^\/bn/, '') ? 'page' : undefined} className={`hidden aria-[current]:text-ink sm:flex ${link}`}>{l.text}</a>)}
            <a href={sitePath(other, path)} lang={other} hrefLang={other} className={`flex ${link}`}>{t.other}</a>
            <a href={signupUrl(lang)} className={`hidden sm:flex ${link}`}>{t.nav.signIn}</a>
            <a href={signupUrl(lang)} className="flex h-9 items-center rounded-full bg-ink px-4 font-medium text-white transition-colors hover:bg-black">{t.nav.start}</a>
          </nav>
        </div>
      </header>
      {top}
      <main className="flex-1">{children}</main>
      <footer className="bg-paper text-[15px] text-muted">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-8`}>
          <p>{t.footer}</p>
          <nav aria-label={t.legal.terms} className="flex flex-wrap gap-x-7">
            {[...links, { href: sitePath(lang, '/terms'), text: t.legal.terms }, { href: sitePath(lang, '/privacy'), text: t.legal.privacy }].map((l) => (
              <a key={l.href} href={l.href} className={`flex ${link}`}>{l.text}</a>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Title of a page below the menu. */
export function Top({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`${wrap} pb-12 pt-12 sm:pb-16 sm:pt-20`}>
      {children}
      <h1 className="display max-w-4xl text-[2.75rem] leading-[1.05] sm:text-[4.5rem] sm:leading-[1.02] lang-bn:leading-[1.25]">{title}</h1>
      {text && <p className={`${lead} mt-5 max-w-[52ch]`}>{text}</p>}
    </div>
  );
}

export function Questions({ items }: { items: string[][] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([question, answer]) => (
        <details key={question} className="group">
          <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-6 py-5 text-[19px] font-medium tracking-[-0.018em] [&::-webkit-details-marker]:hidden">
            {question}
            <Plus aria-hidden size={22} strokeWidth={1.7} className="shrink-0 text-muted transition-transform duration-300 ease-out group-open:rotate-45" />
          </summary>
          <p className="max-w-[62ch] pb-7 pr-10 text-[17px] leading-[1.6] text-muted">{answer}</p>
        </details>
      ))}
    </div>
  );
}
