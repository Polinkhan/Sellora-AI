import { PLANS, PLAN_NAMES, PLAN_FEATURES, PLAN_POINTS, TRIAL_CREDITS, TRIAL_DAYS, formatTaka, type Language } from '@sellora/shared';
import type { Metadata } from 'next';
import sample from '@/app/site/sample.webp';
import { Questions, SiteFrame, startButton } from '@/components/site/frame';
import { Phone } from '@/components/site/phone';
import { COPY, fill, signupUrl, sitePath } from '@/lib/site/copy';
import { LOOKS } from '@/lib/site/example';
import { siteMeta } from '@/lib/site/meta';
import { localDigits } from '@/lib/text';

type Props = { params: Promise<{ lang: Language }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => siteMeta((await params).lang, '');

const wrap = 'mx-auto max-w-6xl px-4 sm:px-6';
const heading = 'text-balance text-3xl font-bold tracking-tight sm:text-4xl';

export default async function LandingPage({ params }: Props) {
  const { lang } = await params;
  const t = COPY[lang];
  const values = { days: localDigits(TRIAL_DAYS, lang), credits: localDigits(TRIAL_CREDITS, lang) };
  const label = t.order.label;
  return (
    <SiteFrame lang={lang} path="">
      <section className="bg-brand-tint">
        <div className={`${wrap} grid gap-12 py-12 sm:py-16 lg:grid-cols-[1fr_375px] lg:gap-20 lg:py-20`}>
          <div className="flex flex-col">
            <h1 className={`text-balance text-[2.6rem] font-extrabold tracking-tight sm:text-6xl lg:text-[4.25rem] ${lang === 'bn' ? 'leading-[1.25] lg:text-6xl lg:leading-[1.25]' : 'leading-[1.04] lg:leading-[1.02]'}`}>{t.hero.title}</h1>
            <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-slate sm:text-xl">{t.hero.text}</p>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href={signupUrl(lang)} className={startButton}>{fill(t.hero.start, values)}</a>
              <a href={sitePath(lang, '/pricing')} className="flex h-12 items-center font-semibold text-brand hover:underline">{t.hero.prices}</a>
            </div>
            <p className="mt-3 text-sm text-slate">{fill(t.hero.note, values)}</p>
            <div className="mt-12 lg:mt-auto lg:pt-12">
              <h2 className="font-semibold">{t.hero.sent}</h2>
              <div className="mt-3 flex max-w-xl items-start gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small local file */}
                <img src={sample.src} width={sample.width} height={sample.height} alt="" className="size-28 shrink-0 rounded-2xl sm:size-36" />
                <p className="rounded-2xl rounded-tl-none bg-white p-4 text-lg leading-relaxed sm:p-5">{t.hero.sentText}</p>
              </div>
            </div>
          </div>
          <div>
            <h2 className="mb-3 font-semibold lg:sr-only">{t.hero.seen}</h2>
            <Phone lang={lang} looks={LOOKS.map((id) => ({ id, name: t.looks[id] }))} label={t.hero.look} title={t.hero.seen} hint={t.hero.hint} />
          </div>
        </div>
      </section>

      <section className={`${wrap} grid gap-12 py-16 sm:py-24 lg:grid-cols-[1fr_360px] lg:gap-20`}>
        <div>
          <h2 className={heading}>{t.order.title}</h2>
          <ol className="mt-8 border-l-2 border-line">
            {t.order.steps.map(([title, text]) => (
              <li key={title} className="relative pb-8 pl-7 last:pb-0">
                <span aria-hidden className="absolute -left-[7px] top-2 size-3 rounded-full bg-brand" />
                <h3 className="text-lg font-semibold">{title}</h3>
                <p className="mt-1 max-w-[60ch] leading-relaxed text-slate">{text}</p>
              </li>
            ))}
          </ol>
        </div>
        <figure className="self-center">
          <div className="border-2 border-ink bg-white text-ink">
            <div className="flex items-center justify-between border-b-2 border-ink px-4 py-3 font-bold"><span>{label.courier}</span><span className="tabular-nums">{label.order} {localDigits(1042, lang)}</span></div>
            <div className="border-b-2 border-ink px-4 py-4">
              <p className="text-sm">{label.to}</p>
              <p className="mt-1 text-xl font-bold">{label.name}</p>
              <p className="mt-1 tabular-nums">{lang === 'bn' ? '০১৭XX-XXXXXX' : '017XX-XXXXXX'}</p>
              <p className="mt-1 leading-snug">{label.address}</p>
            </div>
            <div className="px-4 py-4">
              <p className="text-sm">{label.cash}</p>
              <p className="text-4xl font-extrabold tabular-nums">{formatTaka(258_000, lang)}</p>
              <p className="mt-2 text-sm">{label.item}</p>
            </div>
          </div>
          <figcaption className="mt-3 text-sm text-slate">{label.caption}</figcaption>
        </figure>
      </section>

      <section className="border-y border-line bg-paper">
        <div className={`${wrap} grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-2 lg:gap-20`}>
          <figure className="order-last max-w-md lg:order-first">
            <div className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="flex items-center gap-3 p-4">
                <span aria-hidden className="flex size-10 items-center justify-center rounded-full bg-[#501733] font-bold text-white">{t.posts.shop[0]}</span>
                <p className="leading-tight"><b className="font-semibold">{t.posts.shop}</b><br /><span className="text-sm text-slate">{t.posts.when}</span></p>
              </div>
              <p className="px-4 pb-4 leading-relaxed">{t.posts.caption}</p>
              {/* eslint-disable-next-line @next/next/no-img-element -- a small local file */}
              <img src={sample.src} width={sample.width} height={sample.height} alt="" loading="lazy" className="aspect-[5/4] w-full object-cover" />
              <p className="flex justify-between border-t border-line px-4 py-3 text-sm font-semibold"><span>{t.posts.result}</span><span className="tabular-nums">{localDigits(6, lang)}</span></p>
            </div>
            <figcaption className="mt-3 text-sm text-slate">{t.posts.note}</figcaption>
          </figure>
          <div>
            <h2 className={heading}>{t.posts.title}</h2>
            <p className="mt-5 max-w-[60ch] text-lg leading-relaxed text-slate">{t.posts.text}</p>
          </div>
        </div>
      </section>

      <section className={`${wrap} py-16 sm:py-24`}>
        <h2 className={heading}>{t.money.title}</h2>
        <dl className="mt-8 divide-y divide-line border-y border-line">
          {t.money.rows.map(([name, text]) => (
            <div key={name} className="grid gap-1 py-5 sm:grid-cols-[14rem_1fr] sm:gap-8">
              <dt className="text-lg font-semibold">{name}</dt>
              <dd className="max-w-[60ch] leading-relaxed text-slate">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-y border-line bg-paper">
        <div className={`${wrap} py-16 sm:py-24`}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h2 className={heading}>{t.prices.title}</h2>
            <a href={sitePath(lang, '/pricing')} className="flex h-11 items-center font-semibold text-brand hover:underline">{t.prices.all}</a>
          </div>
          <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-slate">{fill(t.prices.text, values)}</p>
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {PLANS.map((p) => (
              <li key={p} className="grid gap-x-8 gap-y-1 py-5 sm:grid-cols-[8rem_1fr_auto] sm:items-baseline">
                <h3 className="text-lg font-semibold">{PLAN_NAMES[p]}</h3>
                <p className="text-slate">{PLAN_POINTS[p].intro[lang]}</p>
                <p className="tabular-nums"><b className="text-xl font-bold">{formatTaka(PLAN_FEATURES[p].monthly, lang)}</b> <span className="text-slate">{t.prices.month}</span></p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${wrap} max-w-4xl py-16 sm:py-24`}>
        <h2 className={`${heading} mb-8`}>{t.faqTitle}</h2>
        <Questions items={t.faq} />
      </section>

      <section className="bg-brand text-white">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-x-12 gap-y-6 py-14 sm:py-20`}>
          <div>
            <h2 className={heading}>{t.last.title}</h2>
            <p className="mt-3 text-lg text-white/85">{t.last.text}</p>
          </div>
          <a href={signupUrl(lang)} className="inline-flex h-12 items-center rounded-xl bg-white px-6 font-semibold text-brand hover:bg-brand-tint focus-visible:outline-white">{fill(t.hero.start, values)}</a>
        </div>
      </section>
    </SiteFrame>
  );
}
