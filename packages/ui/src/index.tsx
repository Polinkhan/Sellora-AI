/** Small pieces shared by the seller console and the platform admin. */
import { ArrowLeft, CircleAlert, Package, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

export const inputClass =
  'h-11 w-full rounded-[10px] border border-line bg-white px-3.5 text-base font-normal text-ink shadow-[inset_0_1px_2px_rgb(9_46_36/0.04)] outline-none transition-[border-color,box-shadow] placeholder:text-muted/80 hover:border-muted/50 focus:border-brand focus:ring-4 focus:ring-brand/10 disabled:bg-paper disabled:text-muted sm:text-[15px]';

const BUTTONS = {
  primary: 'bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.16),0_1px_2px_rgb(6_37_29/0.3)] hover:bg-brand-dark',
  secondary: 'bg-white text-ink shadow-[0_0_0_1px_rgb(9_46_36/0.13),0_1px_2px_rgb(9_46_36/0.07)] hover:bg-paper',
  danger: 'bg-white text-danger shadow-[0_0_0_1px_rgb(168_39_74/0.22),0_1px_2px_rgb(9_46_36/0.05)] hover:bg-danger-tint',
  quiet: 'text-slate hover:bg-ink/5 hover:text-ink',
};

export function buttonClass(kind: keyof typeof BUTTONS = 'primary') {
  return `inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-4 text-sm font-semibold transition-[background-color,box-shadow,scale] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 [&_svg]:size-[18px] [&_svg]:shrink-0 ${BUTTONS[kind]}`;
}

export function Button({ kind = 'primary', className = '', ...props }: ComponentProps<'button'> & { kind?: keyof typeof BUTTONS }) {
  return <button type="button" {...props} className={`${buttonClass(kind)} ${className}`} />;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      {label}
      {children}
      {error ? (
        <span className="text-sm font-medium text-danger">{error}</span>
      ) : (
        hint && <span className="text-sm font-normal text-muted">{hint}</span>
      )}
    </label>
  );
}

export function TakaInput(props: ComponentProps<'input'>) {
  return (
    <span className="relative block">
      <span aria-hidden className="absolute inset-y-0 left-3.5 flex items-center font-normal text-muted">৳</span>
      <input inputMode="decimal" autoComplete="off" {...props} className={`${inputClass} pl-8`} />
    </span>
  );
}

export function Card({ id, title, action, children }: { id?: string; title?: string; /** At the end of the title's line. */ action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="card flex min-w-0 scroll-mt-4 flex-col gap-4 p-5 sm:p-6">
      {(title || action) && <div className="flex min-h-6 items-center justify-between gap-4">{title && <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>}{action}</div>}
      {children}
    </section>
  );
}

export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[28px] font-semibold leading-9 tracking-[-0.02em] [overflow-wrap:anywhere]">{title}</h1>
        {note && <div className="mt-1 text-[15px] text-muted">{note}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex animate-in items-start gap-2.5 rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">
      <CircleAlert aria-hidden className="mt-px size-[18px] shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export function Empty({ title, text, icon: Icon = Package, children }: { title: string; text: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-16 text-center">
      <span aria-hidden className="mb-5 grid size-14 place-items-center rounded-2xl bg-brand-tint text-brand"><Icon size={26} strokeWidth={1.6} /></span>
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-sm text-[15px] text-slate">{text}</p>
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'strong' | 'danger' | 'warn'; children: ReactNode }) {
  const tones = {
    neutral: 'bg-ink/[0.06] text-slate',
    warn: 'bg-warn-tint text-warn',
    brand: 'bg-brand-tint text-brand',
    strong: 'bg-brand text-white',
    danger: 'bg-danger-tint text-danger',
  };
  return <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function dateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Dhaka',
  });
}

/** The first letter on a tile: people and shops without a picture. */
export function Initial({ name, className = 'size-10 rounded-full bg-brand-tint text-brand' }: { name: string; className?: string }) {
  return <span aria-hidden className={`grid shrink-0 place-items-center text-sm font-semibold uppercase ${className}`}>{[...name.trim()][0] ?? '?'}</span>;
}

/** Keeps the page's shape while its data is on the way. */
export function Skeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <div role="status" data-loading className="card divide-y divide-line overflow-hidden">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="flex items-center gap-4 px-5 py-4">
          <span className="shimmer size-10 shrink-0 rounded-xl" />
          <span className="flex flex-1 flex-col gap-2"><span className="shimmer h-3 rounded-full" style={{ width: `${34 - (i % 3) * 6}%` }} /><span className="shimmer h-2.5 w-1/5 rounded-full" /></span>
          <span className="shimmer h-3 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export const backClass = 'group -mb-2 inline-flex items-center gap-1.5 self-start rounded-lg py-1 text-sm font-medium text-muted hover:text-ink';
export function BackArrow() {
  return <ArrowLeft aria-hidden size={16} className="transition-transform group-hover:-translate-x-0.5" />;
}

export { HumanCheck } from './human-check';
