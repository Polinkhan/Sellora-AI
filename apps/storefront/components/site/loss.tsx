'use client';

import { formatTaka, type Language } from '@sellora/shared';
import { useState } from 'react';
import type { Copy } from '@/lib/site/copy';
import { localDigits } from '@/lib/text';

/** What returned parcels cost in a month, with the seller's own numbers. */
export function LossCalculator({ lang, words: t }: { lang: Language; words: Copy['loss'] }) {
  const [orders, setOrders] = useState(300);
  const [share, setShare] = useState(15);
  const [each, setEach] = useState(150);
  const month = Math.round((orders * share) / 100) * each;
  const [before, after] = t.third.split('{price}') as [string, string];
  const rows = [
    { label: t.orders, value: orders, set: setOrders, min: 20, max: 2000, step: 10, say: orders.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en-IN') },
    { label: t.share, value: share, set: setShare, min: 1, max: 40, step: 1, say: `${localDigits(share, lang)}%` },
    { label: t.each, value: each, set: setEach, min: 50, max: 400, step: 10, say: formatTaka(each * 100, lang) },
  ];
  return (
    <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
      <div className="flex flex-col gap-9">
        {rows.map((r) => (
          <label key={r.label} className="block">
            <span className="flex items-baseline justify-between gap-4 text-[19px] tracking-[-0.015em]"><span className="text-muted">{r.label}</span><span className="font-semibold tabular-nums">{r.say}</span></span>
            <input type="range" min={r.min} max={r.max} step={r.step} value={r.value} aria-valuetext={r.say} onChange={(e) => r.set(Number(e.target.value))} className="slider mt-3" style={{ '--at': `${((r.value - r.min) / (r.max - r.min)) * 100}%` } as React.CSSProperties} />
          </label>
        ))}
      </div>
      <div aria-live="polite">
        <p className="display text-[4rem] leading-none tabular-nums sm:text-[6.5rem]">{formatTaka(month * 100, lang)}</p>
        <p className="mt-3 text-[21px] tracking-[-0.018em] text-muted">{t.month}</p>
        <p className="mt-8 max-w-[24ch] text-[1.6rem] font-medium leading-[1.3] tracking-[-0.025em] text-brand lang-bn:leading-[1.5]">{before}<span className="tabular-nums">{formatTaka(Math.round(month * 4) * 100, lang)}</span>{after}</p>
      </div>
    </div>
  );
}
