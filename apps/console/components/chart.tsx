'use client';

import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useT } from '@/lib/i18n';

export type Point = { label: string; value: number };

/** A round number at or above the largest value, so the axis reads 0, 50, 100 and not 0, 43.5, 87. */
export function niceMax(max: number): number {
  if (max <= 4) return 4;
  const size = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 5, 8, 10].map((n) => n * size).find((n) => n >= max)!;
}

/** One measure over time or by hour. The figure under the pointer shows on top; the table holds them all. */
export function Columns({ title, points, format, short, unit }: { title: string; points: Point[]; format: (n: number) => string; /** For the axis. */ short?: (n: number) => string; /** Column heading in the table. */ unit: string }) {
  const t = useT();
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...points.map((p) => p.value)));
  const axis = short ?? format;
  const shown = at === null ? null : points[at];
  const middle = Math.floor((points.length - 1) / 2);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(points.length - 1, Math.max(0, Math.floor(((e.clientX - box.left) / box.width) * points.length))));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((i) => Math.min(points.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : points.length)) + step)));
  };

  return (
    <figure aria-labelledby={id} className="flex flex-col gap-3">
      <figcaption className="flex min-h-6 flex-wrap items-baseline justify-between gap-x-4">
        <span id={id} className="text-[17px] font-semibold tracking-tight">{title}</span>
        <span role="status" className="text-sm text-slate">{shown && <><strong className="font-semibold text-ink">{format(shown.value)}</strong> {shown.label}</>}</span>
      </figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-x-3 text-xs text-muted">
        <div aria-hidden className="flex h-40 flex-col items-end justify-between tabular-nums">{[top, top / 2, 0].map((n) => <span key={n} className="-my-2 leading-4">{axis(n)}</span>)}</div>
        <div
          tabIndex={0}
          role="group"
          aria-label={t('{title}. Use the arrow keys to read each value.', { title })}
          onPointerMove={move}
          onPointerDown={move}
          onPointerLeave={() => setAt(null)}
          onKeyDown={key}
          onBlur={() => setAt(null)}
          className="relative h-40 rounded-sm"
        >
          <span aria-hidden className="absolute inset-x-0 top-0 border-t border-line" />
          <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-line" />
          <span aria-hidden className="absolute inset-x-0 bottom-0 border-t border-muted/50" />
          <div aria-hidden className="absolute inset-0 flex items-end">
            {points.map((p, i) => (
              <span key={i} className={`flex h-full flex-1 items-end justify-center ${points.length > 45 ? 'px-px sm:px-0.5' : 'px-0.5'} ${at === i ? 'bg-paper' : ''}`}>
                <span className={`w-full max-w-6 ${points.length > 45 ? 'rounded-t-[2px]' : 'rounded-t-[4px]'} ${at === i ? 'bg-deep' : 'bg-brand'}`} style={{ height: p.value ? `max(2px, ${(p.value / top) * 100}%)` : 0 }} />
              </span>
            ))}
          </div>
        </div>
        <span />
        <div aria-hidden className="mt-2 flex justify-between"><span>{points[0]?.label}</span>{points.length > 4 && <span>{points[middle]?.label}</span>}<span>{points.at(-1)?.label}</span></div>
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer font-semibold text-brand">{t('Show as a table')}</summary>
        <div className="mt-2 max-h-72 overflow-y-auto rounded-xl border border-line">
          <table className="w-full">
            <thead className="sr-only"><tr><th>{title}</th><th>{unit}</th></tr></thead>
            <tbody className="divide-y divide-line">{points.map((p, i) => <tr key={i}><td className="px-4 py-2">{p.label}</td><td className="px-4 py-2 text-right font-semibold tabular-nums">{format(p.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** A share of a whole, drawn as a thin bar beside its number. */
export function Share({ value, max }: { value: number; max: number }) {
  return (
    <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-brand-tint">
      <span className="block h-full rounded-full bg-brand" style={{ width: `${max ? Math.max(value ? 2 : 0, (value / max) * 100) : 0}%` }} />
    </span>
  );
}
