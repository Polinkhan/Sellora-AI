'use client';

import { useId, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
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
        <span id={id} className="text-[21px] font-semibold leading-7 tracking-[-0.02em]">{title}</span>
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
              <span key={i} className={`flex h-full flex-1 items-end justify-center ${points.length > 45 ? 'px-px sm:px-0.5' : 'px-0.5'} ${at === i ? 'bg-field' : ''}`}>
                <span className={`w-full max-w-6 ${points.length > 45 ? 'rounded-t-[2px]' : 'rounded-t-[4px]'} ${at === i ? 'bg-ink' : 'bg-brand'}`} style={{ height: p.value ? `max(2px, ${(p.value / top) * 100}%)` : 0 }} />
              </span>
            ))}
          </div>
        </div>
        <span />
        <div aria-hidden className="mt-2 flex justify-between"><span>{points[0]?.label}</span>{points.length > 4 && <span>{points[middle]?.label}</span>}<span>{points.at(-1)?.label}</span></div>
      </div>
      <details className="text-sm">
        <summary className="w-fit cursor-pointer text-brand">{t('Show as a table')}</summary>
        <div className="mt-2 max-h-72 overflow-y-auto rounded-2xl bg-field">
          <table className="w-full">
            <thead className="sr-only"><tr><th>{title}</th><th>{unit}</th></tr></thead>
            <tbody className="divide-y divide-line">{points.map((p, i) => <tr key={i}><td className="px-4 py-2">{p.label}</td><td className="px-4 py-2 text-right font-semibold tabular-nums">{format(p.value)}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

/** A curve through every point that never swings past them: monotone cubic. */
function curve(ys: number[], w: number): string[] {
  const n = ys.length;
  if (n < 2) return [];
  const h = w / (n - 1);
  const d = ys.slice(1).map((y, i) => (y - ys[i]!) / h);
  const m = ys.map((_, i) => (i === 0 ? d[0]! : i === n - 1 ? d[n - 2]! : d[i - 1]! * d[i]! <= 0 ? 0 : (2 * d[i - 1]! * d[i]!) / (d[i - 1]! + d[i]!)));
  return ys.slice(1).map((y, i) => `C${(i * h + h / 3).toFixed(2)},${(ys[i]! + (m[i]! * h) / 3).toFixed(2)} ${((i + 1) * h - h / 3).toFixed(2)},${(y - (m[i + 1]! * h) / 3).toFixed(2)} ${((i + 1) * h).toFixed(2)},${y.toFixed(2)}`);
}

/** One measure day by day, drawn as a line over a soft wash. Runs from edge to edge of its card. */
export function Trend({ title, points, format, unit, className = 'h-56', note, table = true, open = false }: { title: string; points: (Point & { note?: string })[]; format: (n: number) => string; unit: string; className?: string; /** Under the value of the day in hand. */ note?: (at: number) => string; table?: boolean; /** The last day isn't over, so its line is dashed. */ open?: boolean }) {
  const t = useT();
  const id = useId();
  const [at, setAt] = useState<number | null>(null);
  const top = niceMax(Math.max(0, ...points.map((p) => p.value))) * 1.06;
  const ys = points.map((p) => 100 - (p.value / top) * 100);
  const parts = curve(ys, 1000);
  const start = `M0,${ys[0]}`;
  const whole = start + parts.join('');
  const line = open && parts.length > 1 ? start + parts.slice(0, -1).join('') : whole;
  const rest = open && parts.length > 1 ? `M${1000 - 1000 / (ys.length - 1)},${ys.at(-2)}${parts.at(-1)}` : '';
  const last = points.length - 1;
  const x = (i: number) => (last > 0 ? (i / last) * 100 : 0);
  const shown = at ?? null;

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setAt(Math.min(last, Math.max(0, Math.round(((e.clientX - box.left) / box.width) * last))));
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setAt((i) => Math.min(last, Math.max(0, (i ?? last) + (i === null ? 0 : step))));
  };
  return (
    <figure aria-label={title} className="flex min-w-0 flex-col">
      <div
        tabIndex={0}
        role="group"
        aria-label={t('{title}. Use the arrow keys to read each value.', { title })}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
        onBlur={() => setAt(null)}
        className={`relative touch-pan-y focus-visible:outline-offset-[-3px] ${className}`}
      >
        <svg aria-hidden viewBox="0 0 1000 100" preserveAspectRatio="none" className="absolute inset-0 size-full text-brand">
          <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity="0.22" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
          {!!parts.length && <path d={`${whole}L1000,100L0,100Z`} fill={`url(#${id})`} />}
          {!!parts.length && <path d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
          {rest && <path d={rest} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" vectorEffect="non-scaling-stroke" />}
        </svg>
        {shown !== null && points[shown] && (
          <>
            <span aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-ink/25" style={{ left: `${x(shown)}%` }} />
            <span aria-hidden className="pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-surface bg-brand shadow-[0_1px_5px_rgb(0_0_0/0.3)]" style={{ left: `${x(shown)}%`, top: `${ys[shown]}%` }} />
            <span role="status" className="glass float pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-xl px-3 py-2 text-sm" style={{ left: `clamp(0.75rem, calc(${x(shown)}% - 4.5rem), calc(100% - 10rem))` }}>
              <span className="block font-semibold tabular-nums">{format(points[shown].value)}</span>
              <span className="block text-xs text-muted">{points[shown].label}{note && `, ${note(shown)}`}</span>
            </span>
          </>
        )}
      </div>
      <div aria-hidden className="flex justify-between border-t border-line px-5 py-3 text-xs text-muted sm:px-7"><span>{points[0]?.label}</span>{points.length > 4 && <span>{points[Math.floor(last / 2)]?.label}</span>}<span>{points.at(-1)?.label}</span></div>
      {table && (
        <details className="px-5 pb-5 text-sm sm:px-7">
          <summary className="w-fit cursor-pointer text-brand">{t('Show as a table')}</summary>
          <div className="mt-3 max-h-72 overflow-y-auto rounded-2xl bg-field">
            <table className="w-full">
              <thead className="sr-only"><tr><th>{title}</th><th>{unit}</th></tr></thead>
              <tbody className="divide-y divide-line">{points.map((p, i) => <tr key={i}><td className="px-4 py-2">{p.label}</td><td className="px-4 py-2 text-right font-medium tabular-nums">{format(p.value)}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      )}
    </figure>
  );
}

/** Two parts of a whole as a ring, with the first part's share in the middle. */
export function Ring({ value, max, size = 132, children }: { value: number; max: number; size?: number; children?: ReactNode }) {
  const share = max ? value / max : 0;
  const round = 2 * Math.PI * 42;
  return (
    <span className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-field-strong" />
        {share > 0 && <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${share * round} ${round}`} className="stroke-brand transition-[stroke-dasharray] duration-1000 ease-out" />}
      </svg>
      <span className="relative text-center">{children}</span>
    </span>
  );
}

/** A share of a whole, drawn as a thin bar beside its number. */
export function Share({ value, max }: { value: number; max: number }) {
  return (
    <span aria-hidden className="block h-2 overflow-hidden rounded-full bg-field">
      <span className="block h-full rounded-full bg-brand" style={{ width: `${max ? Math.max(value ? 2 : 0, (value / max) * 100) : 0}%` }} />
    </span>
  );
}
