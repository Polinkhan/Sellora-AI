import { TRIAL_CREDITS, TRIAL_DAYS, formatTaka, type Language } from '@sellora/shared';
import type { Metadata } from 'next';
import bag from '@/app/site/media/bag.webp';
import cup from '@/app/site/media/cup.webp';
import door from '@/app/site/media/door.webp';
import honey from '@/app/site/media/honey.webp';
import jhumka from '@/app/site/media/jhumka.webp';
import pageBn from '@/app/site/media/page-bn.webp';
import pageEn from '@/app/site/media/page-en.webp';
import seller from '@/app/site/media/seller.webp';
import shoe from '@/app/site/media/shoe.webp';
import snap from '@/app/site/media/snap.webp';
import studio from '@/app/site/media/studio.webp';
import { Compare } from '@/components/site/compare';
import { Film } from '@/components/site/film';
import { Questions, SiteFrame, heading, lead, mainButton, quietButton, wrap } from '@/components/site/frame';
import { LossCalculator } from '@/components/site/loss';
import { Device, Phone } from '@/components/site/phone';
import { PlanCards } from '@/components/site/plans';
import { Tiles } from '@/components/site/tiles';
import { COPY, fill, signupUrl, sitePath } from '@/lib/site/copy';
import { LOOKS } from '@/lib/site/example';
import { siteMeta } from '@/lib/site/meta';
import { localDigits } from '@/lib/text';

type Props = { params: Promise<{ lang: Language }> };
export const generateMetadata = async ({ params }: Props): Promise<Metadata> => siteMeta((await params).lang, '');

/* eslint-disable @next/next/no-img-element -- every photo is already the right size */

const GOODS = { jhumka, honey, bag, shoe, cup };

export default async function LandingPage({ params }: Props) {
  const { lang } = await params;
  const t = COPY[lang];
  const bn = lang === 'bn';
  const values = { days: localDigits(TRIAL_DAYS, lang), credits: localDigits(TRIAL_CREDITS, lang) };
  const shop = bn ? pageBn : pageEn;
  return (
    <SiteFrame lang={lang} path="">
      {/* The cloth comes in from the left and goes into the phone. */}
      <section className="relative overflow-hidden lg:h-[max(700px,min(100svh-56px,880px))]">
        <div className={`${wrap} relative z-10 pt-14 sm:pt-20 lg:pt-[clamp(56px,11vh,120px)]`}>
          <h1 className={`display whitespace-pre-line ${bn ? 'text-[2.6rem] leading-[1.25] sm:text-[4.6rem] lg:text-[clamp(3.6rem,5.2vw,4.75rem)]' : 'text-[clamp(2.6rem,11.4vw,5.5rem)] leading-[1] tracking-[-0.055em] lg:text-[clamp(4rem,6.2vw,5.5rem)]'}`}>{t.hero.title}</h1>
          <p className={`${lead} mt-7 max-w-[32rem]`}>{t.hero.text}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a href={signupUrl(lang)} className={mainButton}>{fill(t.hero.start, values)}</a>
            <a href={sitePath(lang, '/pricing')} className={quietButton}>{t.hero.prices}</a>
          </div>
          <p className="mt-4 text-[15px] text-muted">{fill(t.hero.note, values)}</p>
        </div>
        <div className="relative h-[560px] lg:absolute lg:inset-0 lg:h-auto">
          <Film pause={t.hero.pause} play={t.hero.play} className="absolute right-[calc(50%-90px)] top-16 w-[900px] sm:w-[1100px] lg:bottom-[-15%] lg:left-0 lg:right-auto lg:top-auto lg:w-[calc(50vw+520px)] lg:max-w-none" />
          <div className={`${wrap} pointer-events-none absolute inset-0`}>
            <div className="relative h-full">
              <div className="absolute left-1/2 top-10 -translate-x-1/2 lg:left-auto lg:right-6 lg:top-[6%] lg:translate-x-0">
                <Device className="w-[310px] lg:w-[368px]">
                  <img src={shop.src} width={shop.width} height={shop.height} alt={t.hero.phone} fetchPriority="high" className="w-full" />
                </Device>
                <div className="hero-note glass float absolute -left-8 top-[38%] flex items-center gap-3 rounded-[22px] py-3 pl-3 pr-5 lg:-left-32">
                  <img src={studio.src} alt="" className="size-12 rounded-xl object-cover" />
                  <p className="text-[15px] leading-5"><b className="block font-semibold">{t.hero.order}</b><span className="text-muted">{fill(t.hero.cash, { price: formatTaka(258_000, lang) })}</span></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="bg-paper">
        <div className={`${wrap} grid items-center gap-12 py-20 sm:py-32 lg:grid-cols-[1fr_minmax(0,560px)] lg:gap-20`}>
          <div>
            <h2 className={heading}>{t.photo.title}</h2>
            <p className={`${lead} mt-6 max-w-[34ch]`}>{t.photo.text}</p>
          </div>
          <Compare before={snap} after={studio} words={t.photo} />
        </div>
      </section>

      <section className={`${wrap} grid items-center gap-14 py-20 sm:py-32 lg:grid-cols-[400px_1fr] lg:gap-24`}>
        <div className="max-lg:order-last"><Phone lang={lang} looks={LOOKS.map((id) => ({ id, name: t.looks[id] }))} label={t.page.look} title={t.page.seen} hint={t.page.hint} /></div>
        <div>
          <h2 className={heading}>{t.page.title}</h2>
          <p className={`${lead} mt-6 max-w-[42ch]`}>{t.page.text}</p>
          <figure className="mt-10 max-w-md">
            <blockquote className="rounded-[26px] rounded-bl-lg bg-paper px-6 py-5 text-[21px] leading-[1.45] tracking-[-0.018em] lang-bn:leading-[1.65]">{t.page.sent}</blockquote>
            <figcaption className="mt-3 px-1 text-[15px] text-muted">{t.page.sentBy}</figcaption>
          </figure>
        </div>
      </section>

      <section className="overflow-hidden pb-20 sm:pb-28">
        <h2 className={`${heading} ${wrap} text-center`}>{t.goods.title}</h2>
        <ul className="mx-auto mt-12 flex max-w-[1400px] snap-x items-end gap-10 overflow-x-auto px-8 pb-4 sm:gap-14 lg:justify-between lg:gap-8">
          {Object.entries(GOODS).map(([id, photo]) => (
            <li key={id} className="w-40 shrink-0 snap-center text-center sm:w-48 lg:w-auto lg:flex-1">
              <img src={photo.src} width={photo.width} height={photo.height} alt="" loading="lazy" className={`mx-auto h-40 w-full object-contain object-bottom sm:h-52 ${id === 'shoe' ? 'scale-110' : ''}`} />
              <p className="mt-6 text-[17px] tracking-[-0.01em] text-muted">{t.goods.items[id as keyof typeof GOODS]}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="relative flex min-h-[620px] items-end overflow-hidden bg-night text-white lg:min-h-[min(92vh,860px)]">
        <img src={door.src} width={door.width} height={door.height} alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-[58%_30%]" />
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/85 via-black/35 to-black/0" />
        <div className={`${wrap} relative pb-14 pt-60 sm:pb-20`}>
          <h2 className={`${heading} max-w-[16ch]`}>{t.door.title}</h2>
          <p className={`${lead} mt-5 max-w-[46ch] !text-white/80`}>{t.door.text}</p>
        </div>
      </section>

      <section className="bg-paper py-5 sm:py-6">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <Tiles lang={lang} words={t.tiles} />
          <p className="py-7 text-center text-[15px] text-muted">{t.tiles.note}</p>
        </div>
      </section>

      <section className={`${wrap} py-20 sm:py-32`}>
        <h2 className={`${heading} max-w-[18ch]`}>{t.loss.title}</h2>
        <p className={`${lead} mb-14 mt-6 max-w-[48ch]`}>{t.loss.text}</p>
        <LossCalculator lang={lang} words={t.loss} />
      </section>

      <section className="bg-paper">
        <div className={`${wrap} py-20 sm:py-32`}>
          <h2 className={heading}>{t.money.title}</h2>
          <dl className="mt-14 grid gap-x-16 gap-y-12 sm:grid-cols-2">
            {t.money.rows.map(([name, text]) => (
              <div key={name}>
                <dt className="text-[1.6rem] font-semibold tracking-[-0.03em]">{name}</dt>
                <dd className="mt-2 max-w-[40ch] text-[19px] leading-[1.5] tracking-[-0.012em] text-muted lang-bn:leading-[1.7]">{text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className={`${wrap} py-20 sm:py-32`}>
        <div className="mb-12 flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
          <div>
            <h2 className={heading}>{t.prices.title}</h2>
            <p className={`${lead} mt-5 max-w-[46ch]`}>{fill(t.prices.text, values)}</p>
          </div>
          <a href={sitePath(lang, '/pricing')} className={quietButton}>{t.prices.all}</a>
        </div>
        <PlanCards lang={lang} short />
      </section>

      <section className={`${wrap} grid gap-10 pb-20 sm:pb-32 lg:grid-cols-[1fr_1.7fr] lg:gap-20`}>
        <h2 className={heading}>{t.faqTitle}</h2>
        <Questions items={t.faq} />
      </section>

      <section className="relative flex min-h-[640px] items-end overflow-hidden bg-night text-white lg:min-h-[min(94vh,880px)]">
        <img src={seller.src} width={seller.width} height={seller.height} alt="" loading="lazy" className="absolute inset-0 size-full object-cover object-[46%_40%]" />
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-black/80 via-black/25 to-black/0" />
        <div className={`${wrap} relative flex flex-wrap items-end justify-between gap-x-12 gap-y-8 pb-14 pt-72 sm:pb-20`}>
          <div>
            <h2 className={`${heading} max-w-[15ch]`}>{t.last.title}</h2>
            <p className={`${lead} mt-4 !text-white/80`}>{t.last.text}</p>
          </div>
          <a href={signupUrl(lang)} className={`${mainButton} !bg-white !text-ink hover:!bg-white/90`}>{fill(t.hero.start, values)}</a>
        </div>
      </section>
    </SiteFrame>
  );
}
