import { PLANS, PLAN_FEATURES, PLAN_NAMES, PLAN_POINTS, formatTaka, type Language } from '@sellora/shared';
import { Check } from 'lucide-react';
import { COPY, fill, signupUrl } from '@/lib/site/copy';

/** The four plans side by side. The free days run on Starter, so that one stands out. `short` leaves out the points. */
export function PlanCards({ lang, short }: { lang: Language; short?: boolean }) {
  const t = COPY[lang];
  const p = t.prices;
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {PLANS.map((id) => {
        const main = id === 'starter';
        return (
          <li key={id} className="flex flex-col rounded-[28px] bg-paper p-7">
            <h3 className="text-[21px] font-semibold tracking-[-0.025em]">{PLAN_NAMES[id]}</h3>
            <p className="mt-1 text-[15px] leading-6 text-muted sm:min-h-12">{PLAN_POINTS[id].intro[lang]}</p>
            <p className="mt-7 tabular-nums"><b className="text-[2.75rem] font-semibold leading-none tracking-[-0.05em]">{formatTaka(PLAN_FEATURES[id].monthly, lang)}</b> <span className="text-[15px] text-muted">{p.month}</span></p>
            {!short && (
              <>
                <p className="mt-2 text-[15px] text-muted">{fill(p.year, { price: formatTaka(PLAN_FEATURES[id].yearly, lang) })}</p>
                <ul className="mt-7 flex flex-1 flex-col gap-3 text-[15px] leading-[1.45]">
                  {PLAN_POINTS[id].points.map((x) => <li key={x.en} className="flex gap-2.5"><Check aria-hidden size={17} strokeWidth={2.4} className="mt-0.5 shrink-0 text-brand" />{x[lang]}</li>)}
                </ul>
              </>
            )}
            <a href={signupUrl(lang)} aria-label={`${t.nav.start}: ${PLAN_NAMES[id]}`} className={`mt-8 flex h-12 items-center justify-center rounded-full text-[17px] font-medium transition-colors ${main ? 'bg-brand text-on-brand hover:bg-brand-dark' : 'bg-white text-ink hover:bg-field-strong'}`}>{t.nav.start}</a>
          </li>
        );
      })}
    </ul>
  );
}
