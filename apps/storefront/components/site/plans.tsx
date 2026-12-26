import { PLANS, PLAN_FEATURES, PLAN_NAMES, PLAN_POINTS, formatTaka, type Language } from '@sellora/shared';
import { Check } from 'lucide-react';
import { COPY, fill, signupUrl } from '@/lib/site/copy';

/** The four plans side by side. The free days run on Starter, so that one stands out. `short` leaves out the points. */
export function PlanCards({ lang, short }: { lang: Language; short?: boolean }) {
  const t = COPY[lang];
  const p = t.prices;
  return (
    <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {PLANS.map((id) => {
        const main = id === 'starter';
        return (
          <li key={id} className={`flex flex-col rounded-[20px] p-6 sm:p-7 ${main ? 'bg-deep text-white' : 'card'}`}>
            <h3 className="text-xl font-semibold tracking-tight">{PLAN_NAMES[id]}</h3>
            <p className={`mt-1 sm:min-h-12 ${main ? 'text-white/70' : 'text-muted'}`}>{PLAN_POINTS[id].intro[lang]}</p>
            <p className="mt-6 tabular-nums"><b className="text-[2.4rem] font-semibold leading-none tracking-[-0.035em]">{formatTaka(PLAN_FEATURES[id].monthly, lang)}</b> <span className={main ? 'text-white/70' : 'text-muted'}>{p.month}</span></p>
            {!short && (
              <>
                <p className={`mt-2 text-sm ${main ? 'text-white/70' : 'text-muted'}`}>{fill(p.year, { price: formatTaka(PLAN_FEATURES[id].yearly, lang) })}</p>
                <ul className="mt-7 flex flex-1 flex-col gap-3 text-[15px] leading-snug">
                  {PLAN_POINTS[id].points.map((x) => <li key={x.en} className="flex gap-2.5"><Check aria-hidden size={17} strokeWidth={2.4} className={`mt-px shrink-0 ${main ? 'text-mint' : 'text-brand'}`} />{x[lang]}</li>)}
                </ul>
              </>
            )}
            <a href={signupUrl(lang)} aria-label={`${t.nav.start}: ${PLAN_NAMES[id]}`} className={`mt-8 flex h-12 items-center justify-center rounded-xl font-semibold transition-colors ${main ? 'bg-mint text-deep hover:bg-white focus-visible:outline-white' : 'bg-brand-tint text-brand hover:bg-brand hover:text-white'}`}>{t.nav.start}</a>
          </li>
        );
      })}
    </ul>
  );
}
