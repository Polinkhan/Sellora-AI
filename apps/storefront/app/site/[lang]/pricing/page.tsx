import { CREDIT_COSTS, PLANS, PLAN_FEATURES, PLAN_NAMES, PLAN_POINTS, TRIAL_DAYS, formatTaka, type Language, type PlanFeatures } from '@sellora/shared';
import type { Metadata } from 'next';
import { Questions, SiteFrame } from '@/components/site/frame';
import { COPY, fill, signupUrl, type Copy } from '@/lib/site/copy';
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
    [r.sms, (f) => n(f.smsCodes)],
    [r.facebook, (f) => has(f.facebookPages)],
    [r.whatsapp, (f) => t.prices.whatsapp[f.whatsapp]],
    [r.checks, (f) => has(f.fullOrderChecks)],
    [r.domain, (f) => has(f.customDomain)],
    [r.marketing, (f) => has(f.marketing)],
  ];
}

export default async function PricingPage({ params }: Props) {
  const { lang } = await params;
  const t = COPY[lang];
  const p = t.prices;
  return (
    <SiteFrame lang={lang} path="/pricing">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{p.title}</h1>
        <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-slate">{fill(p.text, { days: localDigits(TRIAL_DAYS, lang) })}</p>

        <ul className="mt-10 grid border-l border-t border-line sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((id) => (
            <li key={id} className="flex flex-col border-b border-r border-line p-6">
              <h2 className="text-xl font-bold">{PLAN_NAMES[id]}</h2>
              <p className="mt-1 text-sm text-slate sm:min-h-10">{PLAN_POINTS[id].intro[lang]}</p>
              <p className="mt-5 tabular-nums"><b className="text-3xl font-bold tracking-tight">{formatTaka(PLAN_FEATURES[id].monthly, lang)}</b> <span className="text-slate">{p.month}</span></p>
              <p className="mt-1 text-sm text-slate">{fill(p.year, { price: formatTaka(PLAN_FEATURES[id].yearly, lang) })}</p>
              <ul className="mt-6 flex flex-1 flex-col gap-2.5 text-sm">
                {PLAN_POINTS[id].points.map((x) => <li key={x.en}>{x[lang]}</li>)}
              </ul>
              <a href={signupUrl(lang)} aria-label={`${t.nav.start}: ${PLAN_NAMES[id]}`} className={`mt-7 flex h-11 items-center justify-center rounded-xl font-semibold ${id === 'starter' ? 'bg-brand text-white hover:bg-brand-dark' : 'border border-line hover:border-brand hover:text-brand'}`}>{t.nav.start}</a>
            </li>
          ))}
        </ul>

        <h2 className="mt-20 text-3xl font-bold tracking-tight">{p.compare}</h2>
        <div className="-mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0" tabIndex={0} role="region" aria-label={p.compare}>
          <table className="w-full min-w-[46rem] text-left text-sm">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="w-[34%] py-3 pr-4 font-semibold">{p.feature}</th>
                {PLANS.map((id) => <th key={id} scope="col" className="px-3 py-3 text-base font-bold">{PLAN_NAMES[id]}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows(t, lang).map(([name, value]) => (
                <tr key={name} className="border-b border-line">
                  <th scope="row" className="py-3.5 pr-4 font-medium">{name}</th>
                  {PLANS.map((id) => {
                    const v = value(PLAN_FEATURES[id]);
                    return <td key={id} className={`px-3 py-3.5 tabular-nums ${v === p.no ? 'text-muted' : ''}`}>{v}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-20 grid gap-16 lg:grid-cols-2">
          <section>
            <h2 className="text-3xl font-bold tracking-tight">{p.creditTitle}</h2>
            <p className="mt-3 text-slate">{p.creditText}</p>
            <dl className="mt-6 divide-y divide-line border-y border-line">
              {Object.entries(CREDIT_COSTS).map(([job, cost]) => (
                <div key={job} className="flex justify-between gap-4 py-3.5"><dt>{p.jobs[job as keyof typeof p.jobs]}</dt><dd className="font-bold tabular-nums">{localDigits(cost, lang)}</dd></div>
              ))}
            </dl>
          </section>
          <section>
            <h2 className="mb-6 text-3xl font-bold tracking-tight">{t.faqTitle}</h2>
            <Questions items={p.faq} />
          </section>
        </div>
      </div>
    </SiteFrame>
  );
}
