import { TRIAL_CREDITS, TRIAL_DAYS, formatTaka, type Language } from '@sellora/shared';
import type { Metadata } from 'next';
import sample from '@/app/site/sample.webp';
import { Questions, SiteFrame, heading, mintButton, wrap } from '@/components/site/frame';
import { Phone } from '@/components/site/phone';
import { PlanCards } from '@/components/site/plans';
import { COPY, fill, signupUrl, sitePath } from '@/lib/site/copy';
import { LOOKS } from '@/lib/site/example';
import { siteMeta } from '@/lib/site/meta';
import { localDigits } from '@/lib/text';

type Props = { params: Promise<{ lang: Language }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => siteMeta((await params).lang, '');

export default async function LandingPage({ params }: Props) {
  const { lang } = await params;
  const t = COPY[lang];
  const values = { days: localDigits(TRIAL_DAYS, lang), credits: localDigits(TRIAL_CREDITS, lang) };
  const label = t.order.label;
  const top = (
    <div className={`${wrap} grid gap-14 pt-10 sm:pt-16 lg:grid-cols-[1fr_356px] lg:gap-20 lg:pt-14`}>
      <div className="flex flex-col lg:pb-20">
        <h1 className={`text-balance font-semibold tracking-[-0.045em] ${lang === 'bn' ? 'text-[2.6rem] leading-[1.24] sm:text-6xl sm:leading-[1.22]' : 'text-[3.1rem] leading-[0.98] sm:text-7xl lg:text-[5.4rem] lg:leading-[0.95]'}`}>{t.hero.title}</h1>
        <p className="mt-7 max-w-[34rem] text-lg leading-relaxed text-white/75 sm:text-xl sm:leading-relaxed">{t.hero.text}</p>
        <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
          <a href={signupUrl(lang)} className={mintButton}>{fill(t.hero.start, values)}</a>
          <a href={sitePath(lang, '/pricing')} className="flex h-13 items-center text-[17px] font-medium underline decoration-white/35 underline-offset-[6px] transition-colors hover:decoration-white focus-visible:outline-mint">{t.hero.prices}</a>
        </div>
        <p className="mt-4 text-[15px] text-white/60">{fill(t.hero.note, values)}</p>
        <div className="mt-14 animate-in lg:mt-auto lg:pt-14">
          <h2 className="text-[15px] font-medium text-white/60">{t.hero.sent}</h2>
          <div className="mt-3 flex max-w-xl items-end gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- a small local file */}
            <img src={sample.src} width={sample.width} height={sample.height} alt="" className="size-28 shrink-0 rounded-3xl rounded-bl-md sm:size-36" />
            <p className="rounded-3xl rounded-bl-md bg-white/10 p-5 text-lg leading-snug ring-1 ring-white/10 sm:text-xl sm:leading-snug">{t.hero.sentText}</p>
          </div>
        </div>
      </div>
      <div className="lg:-mb-52">
        <h2 className="mb-3 text-center text-[15px] font-medium text-white/60">{t.hero.seen}</h2>
        <div className="animate-in [animation-delay:180ms] max-lg:pb-12 max-lg:[&_figcaption]:text-white/60"><Phone lang={lang} looks={LOOKS.map((id) => ({ id, name: t.looks[id] }))} label={t.hero.look} title={t.hero.seen} hint={t.hero.hint} /></div>
      </div>
    </div>
  );
  return (
    <SiteFrame lang={lang} path="" top={top}>
      <section className={`${wrap} grid gap-14 pb-20 pt-20 sm:pb-28 lg:grid-cols-[1fr_400px] lg:gap-24 lg:pt-72`}>
        <div>
          <h2 className={heading}>{t.order.title}</h2>
          <ol className="mt-10">
            {t.order.steps.map(([title, text], i) => (
              <li key={title} className="relative flex gap-5 pb-9 before:absolute before:bottom-0 before:left-[17px] before:top-9 before:w-px before:bg-line last:pb-0 last:before:hidden sm:gap-6">
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-tint font-semibold tabular-nums text-brand">{localDigits(i + 1, lang)}</span>
                <div className="pt-1">
                  <h3 className="text-xl font-semibold tracking-tight">{title}</h3>
                  <p className="mt-1.5 max-w-[56ch] text-[17px] leading-relaxed text-slate">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <figure className="self-center rounded-[28px] bg-brand-tint px-6 py-12 sm:px-10 lg:sticky lg:top-10">
          <div className="mx-auto max-w-[320px] -rotate-2 bg-white text-ink shadow-[0_30px_50px_-24px_rgb(6_37_29/0.45)]">
            <div className="flex items-center justify-between border-b-2 border-ink px-5 py-3.5 text-[17px] font-bold"><span>{label.courier}</span><span className="tabular-nums">{label.order} {localDigits(1042, lang)}</span></div>
            <div className="border-b-2 border-ink px-5 py-4">
              <p className="text-sm">{label.to}</p>
              <p className="mt-1 text-xl font-bold">{label.name}</p>
              <p className="mt-1 tabular-nums">{lang === 'bn' ? '০১৭XX-XXXXXX' : '017XX-XXXXXX'}</p>
              <p className="mt-1 leading-snug">{label.address}</p>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm">{label.cash}</p>
              <p className="text-[2.6rem] font-bold leading-tight tracking-tight tabular-nums">{formatTaka(258_000, lang)}</p>
              <p className="mt-1 text-sm">{label.item}</p>
              <span aria-hidden className="mt-4 block h-11 bg-[repeating-linear-gradient(90deg,#11201b_0_2px,transparent_2px_5px,#11201b_5px_9px,transparent_9px_11px,#11201b_11px_12px,transparent_12px_16px)]" />
            </div>
          </div>
          <figcaption className="mt-7 text-center text-sm text-slate">{label.caption}</figcaption>
        </figure>
      </section>

      <section className="bg-paper">
        <div className={`${wrap} grid items-center gap-14 py-20 sm:py-28 lg:grid-cols-[440px_1fr] lg:gap-24`}>
          <figure className="order-last w-full max-w-[440px] lg:order-first">
            <div className="card overflow-hidden">
              <div className="flex items-center gap-3 p-5">
                <span aria-hidden className="flex size-11 items-center justify-center rounded-full bg-[#501733] font-semibold text-white">{t.posts.shop[0]}</span>
                <p className="leading-tight"><b className="font-semibold">{t.posts.shop}</b><br /><span className="text-sm text-muted">{t.posts.when}</span></p>
              </div>
              <p className="px-5 pb-5 text-[17px] leading-relaxed">{t.posts.caption}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- a small local file */}
              <img src={sample.src} width={sample.width} height={sample.height} alt="" loading="lazy" className="aspect-[5/4] w-full object-cover" />
              <p className="flex items-center justify-between px-5 py-4 font-medium"><span>{t.posts.result}</span><span className="grid h-8 min-w-8 place-items-center rounded-full bg-brand px-2 font-semibold tabular-nums text-white">{localDigits(6, lang)}</span></p>
            </div>
            <figcaption className="mt-4 text-sm text-muted">{t.posts.note}</figcaption>
          </figure>
          <div>
            <h2 className={heading}>{t.posts.title}</h2>
            <p className="mt-6 max-w-[54ch] text-lg leading-relaxed text-slate sm:text-xl sm:leading-relaxed">{t.posts.text}</p>
          </div>
        </div>
      </section>

      <section className={`${wrap} grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr] lg:gap-24`}>
        <h2 className={heading}>{t.money.title}</h2>
        <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2">
          {t.money.rows.map(([name, text]) => (
            <div key={name} className="border-t-2 border-ink pt-5">
              <dt className="text-xl font-semibold tracking-tight">{name}</dt>
              <dd className="mt-2 text-[17px] leading-relaxed text-slate">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="bg-paper">
        <div className={`${wrap} py-20 sm:py-28`}>
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
            <div>
              <h2 className={heading}>{t.prices.title}</h2>
              <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-slate">{fill(t.prices.text, values)}</p>
            </div>
            <a href={sitePath(lang, '/pricing')} className="flex h-11 items-center text-[17px] font-semibold text-brand underline decoration-brand/30 underline-offset-[6px] hover:decoration-brand">{t.prices.all}</a>
          </div>
          <PlanCards lang={lang} short />
        </div>
      </section>

      <section className={`${wrap} grid gap-10 py-20 sm:py-28 lg:grid-cols-[1fr_1.6fr] lg:gap-24`}>
        <h2 className={heading}>{t.faqTitle}</h2>
        <Questions items={t.faq} />
      </section>

      <section className="border-b border-white/10 bg-deep text-white">
        <div className={`${wrap} flex flex-col items-start gap-8 py-20 sm:py-28 lg:flex-row lg:items-end lg:justify-between`}>
          <div>
            <h2 className="max-w-[16ch] text-balance text-[2.6rem] font-semibold leading-[1.04] tracking-[-0.035em] sm:text-6xl lang-bn:leading-[1.25]">{t.last.title}</h2>
            <p className="mt-5 text-xl text-white/75">{t.last.text}</p>
          </div>
          <a href={signupUrl(lang)} className={mintButton}>{fill(t.hero.start, values)}</a>
        </div>
      </section>
    </SiteFrame>
  );
}
