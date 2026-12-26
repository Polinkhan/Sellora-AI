import type { Language } from '@sellora/shared';
import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { COPY, signupUrl, sitePath } from '@/lib/site/copy';

export const wrap = 'mx-auto w-full max-w-[1180px] px-5 sm:px-8';
/** The main button on the dark green. */
export const mintButton = 'inline-flex h-13 items-center justify-center rounded-xl bg-mint px-7 text-[17px] font-semibold text-deep transition-colors hover:bg-white focus-visible:outline-white';
export const heading = 'text-balance text-[2rem] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[2.75rem] lang-bn:leading-[1.3]';

export function Mark() {
  return (
    <span aria-hidden className="grid size-8 place-items-center rounded-[10px] bg-mint">
      <svg width="17" height="17" viewBox="0 0 24 24" className="fill-deep"><path d="M12 2l2.2 5.8L20 10l-5.8 2.2L12 18l-2.2-5.8L4 10l5.8-2.2z" /></svg>
    </span>
  );
}

/** Header and footer of the public website. `path` is the English path of the page, for the language switch. `top` sits on the dark green below the menu. */
export function SiteFrame({ lang, path, top, children }: { lang: Language; path: string; top: ReactNode; children: ReactNode }) {
  const t = COPY[lang];
  const other: Language = lang === 'bn' ? 'en' : 'bn';
  const links = [
    { href: sitePath(lang, '/pricing'), text: t.nav.pricing },
    { href: sitePath(lang, '/help'), text: t.nav.help },
  ];
  const link = 'h-11 items-center text-white/75 transition-colors hover:text-white focus-visible:outline-mint';
  return (
    <div lang={lang} className="flex min-h-screen flex-col bg-white text-ink">
      <div className="bg-deep text-white">
        <header className={`${wrap} flex h-[72px] items-center justify-between gap-4`}>
          <a href={sitePath(lang)} className="flex items-center gap-2.5 text-xl font-semibold tracking-tight focus-visible:outline-mint"><Mark />Sellora AI</a>
          <nav aria-label={t.nav.menu} className="flex items-center gap-5 text-[15px] font-medium sm:gap-8">
            {links.map((l) => <a key={l.href} href={l.href} className={`hidden sm:flex ${link}`}>{l.text}</a>)}
            <a href={sitePath(other, path)} lang={other} hrefLang={other} className={`flex ${link}`}>{t.other}</a>
            <a href={signupUrl(lang)} className={`flex ${link}`}>{t.nav.signIn}</a>
            <a href={signupUrl(lang)} className="hidden h-10 items-center rounded-[10px] bg-white/10 px-4 font-semibold text-white ring-1 ring-white/15 transition-colors hover:bg-white hover:text-deep focus-visible:outline-mint md:flex">{t.nav.start}</a>
          </nav>
        </header>
        {top}
      </div>
      <main className="flex-1">{children}</main>
      <footer className="bg-deep text-[15px] text-white/70">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-10 gap-y-4 py-9`}>
          <p>{t.footer}</p>
          <nav aria-label={t.legal.terms} className="flex flex-wrap gap-x-7 font-medium">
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
    <div className={`${wrap} pb-14 pt-10 sm:pb-20 sm:pt-16`}>
      {children}
      <h1 className="max-w-4xl text-balance text-[2.6rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-6xl lang-bn:leading-[1.25]">{title}</h1>
      {text && <p className="mt-5 max-w-[60ch] text-lg leading-relaxed text-white/75">{text}</p>}
    </div>
  );
}

export function Questions({ items }: { items: string[][] }) {
  return (
    <div className="divide-y divide-line border-y border-line">
      {items.map(([question, answer]) => (
        <details key={question} className="group">
          <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-6 py-4 text-lg font-medium tracking-tight transition-colors hover:text-brand [&::-webkit-details-marker]:hidden">
            {question}
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-tint text-brand transition-transform group-open:rotate-45"><Plus size={17} /></span>
          </summary>
          <p className="max-w-[65ch] pb-6 pr-10 text-[17px] leading-relaxed text-slate">{answer}</p>
        </details>
      ))}
    </div>
  );
}
