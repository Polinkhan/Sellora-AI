import { CREDIT_COSTS, PLANS, PLAN_FEATURES, PLAN_NAMES, TRIAL_DAYS, type Language, type PlanFeatures } from '@sellora/shared';
import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import { Questions, SiteFrame, Top, heading, wrap } from '@/components/site/frame';
import { PlanCards } from '@/components/site/plans';
import { COPY, fill, type Copy } from '@/lib/site/copy';
import { siteMeta } from '@/lib/site/meta';
import { localDigits } from '@/lib/text';

type Props = { params: Promise<{ lang: Language }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  const t = COPY[lang];
  return siteMeta(lang, '/pricing', t.prices.title, fill(t.prices.text, { days: localDigits(TRIAL_DAYS, lang) }));
}

function rows(t: Copy, lang: Language): [string, (f: PlanFeatures) => string][] {
  const r = t.prices.rows;
  const n = (v: number | null, none = t.prices.noLimit) => (v === null ? none : v.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN'));
  const has = (v: boolean) => (v ? t.prices.yes : t.prices.no);
  return [
    [r.credits, (f) => n(f.credits)],
    [r.products, (f) => n(f.products)],
    [r.orders, (f) => n(f.ordersPerMonth)],
    [r.shops, (f) => n(f.shops)],
    [r.staff, (f) => n(f.staff)],
    [r.couriers, (f) => n(f.couriers, t.prices.all_)],
    [r.selling, () => t.prices.yes],
    [r.sms, (f) => n(f.smsCodes)],
    [r.facebook, (f) => has(f.facebookPages)],
    [r.whatsapp, (f) => t.prices.whatsapp[f.whatsapp]],
    [r.checks, (f) => has(f.fullOrderChecks)],
    [r.domain, (f) => has(f.customDomain)],
    [r.marketing, (f) => has(f.marketing)],
  ];
}

const small = 'display text-[2rem] leading-[1.1] lang-bn:leading-[1.35]';

export default async function PricingPage({ params }: Props) {
  const { lang } = await params;
  const t = COPY[lang];
  const p = t.prices;
  return (
    <SiteFrame lang={lang} path="/pricing" top={<Top title={p.title} text={fill(p.text, { days: localDigits(TRIAL_DAYS, lang) })} />}>
      <div className={`${wrap} pb-20 sm:pb-28`}>
        <PlanCards lang={lang} />

        <h2 className={`${heading} mt-28 sm:mt-36`}>{p.compare}</h2>
        <div className="relative -mx-5 mt-10 overflow-x-auto px-5 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label={p.compare}>
          <table className="w-full min-w-[46rem] text-left text-[17px] tracking-[-0.01em]">
            <thead>
              <tr className="border-b border-line">
                <th scope="col" className="w-[34%] py-4 pr-4 text-[15px] font-normal text-muted">{p.feature}</th>
                {PLANS.map((id) => <th key={id} scope="col" className="px-3 py-4 text-[19px] font-semibold tracking-[-0.02em]">{PLAN_NAMES[id]}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows(t, lang).map(([name, value]) => (
                <tr key={name} className="border-b border-line">
                  <th scope="row" className="py-4.5 pr-4 font-normal">{name}</th>
                  {PLANS.map((id) => {
                    const v = value(PLAN_FEATURES[id]);
                    return <td key={id} className={`px-3 py-4.5 tabular-nums ${v === p.no ? 'text-muted' : ''}`}>{v === p.yes ? <><Check aria-hidden size={18} strokeWidth={2.4} className="text-brand" /><span className="sr-only">{v}</span></> : v}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-28 grid gap-16 sm:mt-36 lg:grid-cols-2 lg:gap-20">
          <section>
            <h2 className={small}>{p.creditTitle}</h2>
            <p className="mt-4 text-[17px] leading-[1.6] text-muted">{p.creditText}</p>
            <dl className="mt-6 divide-y divide-line border-y border-line text-[17px]">
              {Object.entries(CREDIT_COSTS).map(([job, cost]) => (
                <div key={job} className="flex justify-between gap-4 py-4.5"><dt>{p.jobs[job as keyof typeof p.jobs]}</dt><dd className="tabular-nums text-muted">{localDigits(cost, lang)}</dd></div>
              ))}
            </dl>
          </section>
          <section>
            <h2 className={`${small} mb-6`}>{t.faqTitle}</h2>
            <Questions items={p.faq} />
          </section>
        </div>
      </div>
    </SiteFrame>
  );
}
