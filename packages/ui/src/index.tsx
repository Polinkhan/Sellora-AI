/** Small pieces shared by the seller console and the platform admin. */
import { ArrowLeft, CircleAlert, Package, type LucideIcon } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

export const inputClass =
  'h-11 w-full rounded-xl bg-field px-3.5 text-base font-normal text-ink outline-none transition-[background-color,box-shadow] placeholder:text-muted hover:bg-field-strong focus:bg-surface focus:shadow-[0_0_0_2px_var(--color-brand),0_0_0_6px_color-mix(in_srgb,var(--color-brand)_16%,transparent)] disabled:opacity-55 disabled:hover:bg-field sm:text-[15px]';

const BUTTONS = {
  primary: 'bg-brand text-on-brand hover:bg-brand-dark',
  secondary: 'bg-field text-ink hover:bg-field-strong',
  danger: 'bg-danger-tint text-danger hover:brightness-95 dark:hover:brightness-125',
  quiet: 'text-brand hover:bg-field',
};

export function buttonClass(kind: keyof typeof BUTTONS = 'primary') {
  return `inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 text-[15px] font-medium transition-[background-color,filter,scale] duration-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 sm:h-10 [&_svg]:-ml-0.5 [&_svg]:size-[18px] [&_svg]:shrink-0 ${BUTTONS[kind]}`;
}

/** One of several choices that wrap over lines: a category, a size, a tone. */
export const chipClass = (on: boolean) =>
  `inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] font-medium transition-[background-color,color,scale] duration-200 active:scale-[0.97] sm:h-9 sm:text-sm ${on ? 'bg-brand text-on-brand' : 'bg-field text-ink hover:bg-field-strong'}`;

export function Button({ kind = 'primary', className = '', ...props }: ComponentProps<'button'> & { kind?: keyof typeof BUTTONS }) {
  return <button type="button" {...props} className={`${buttonClass(kind)} ${className}`} />;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-2 text-[15px] font-medium">
      {label}
      {children}
      {error ? (
        <span className="text-sm font-normal text-danger">{error}</span>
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

export function Card({ id, title, note, action, children }: { id?: string; title?: string; note?: ReactNode; /** At the end of the title's line. */ action?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="card flex min-w-0 scroll-mt-20 flex-col gap-5 p-5 sm:p-7">
      {(title || action) && (
        <div className="flex min-h-7 items-start justify-between gap-4">
          <div className="min-w-0">
            {title && <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.02em]">{title}</h2>}
            {note && <p className="mt-1 text-[15px] leading-6 text-muted">{note}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** The page's name in large type. Frames with a top bar repeat it there once this has scrolled away. */
export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header data-page-title={title} className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5 pb-1">
      <div className="min-w-0">
        <h1 className="text-[32px] font-semibold leading-[1.12] tracking-[-0.03em] [overflow-wrap:anywhere] md:text-[40px]">{title}</h1>
        {note && <div className="mt-2 text-[17px] leading-6 text-muted">{note}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:[&>a]:flex-1 max-sm:[&>button]:flex-1">{children}</div>}
    </header>
  );
}

/** Two to five views of the same thing. The chosen one lies on top. */
export function Segments<T extends string | number>({ label, value, options, onChange, className = '' }: { label: string; value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (value: T) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={`flex w-fit max-w-full overflow-x-auto rounded-full bg-field p-1 [scrollbar-width:none] ${className}`}>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)} className={segmentClass(key === value)}>{text}</button>
      ))}
    </div>
  );
}
export const segmentClass = (on: boolean) =>
  `flex h-9 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium transition-[background-color,color,box-shadow] duration-200 ${on ? 'bg-surface text-ink shadow-[0_1px_4px_rgb(0_0_0/0.14)] dark:bg-raised' : 'text-muted hover:text-ink'}`;

/** On or off, and it counts at once. */
export function Switch({ className = '', ...props }: Omit<ComponentProps<'input'>, 'type' | 'role'>) {
  return (
    <span className={`relative inline-flex h-8 w-[52px] shrink-0 ${className}`}>
      <input type="checkbox" role="switch" {...props} className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full bg-field-strong transition-colors duration-300 checked:bg-brand disabled:cursor-not-allowed disabled:opacity-45" />
      <span aria-hidden className="pointer-events-none absolute left-[3px] top-[3px] size-[26px] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.22)] transition-transform duration-300 ease-out peer-checked:translate-x-5" />
    </span>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="flex animate-in items-start gap-2.5 rounded-2xl bg-danger-tint px-4 py-3 text-[15px] leading-6 text-danger">
      <CircleAlert aria-hidden className="mt-[3px] size-[18px] shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

export function Empty({ title, text, icon: Icon = Package, children }: { title: string; text: string; icon?: LucideIcon; children?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center px-6 py-20 text-center">
      <Icon aria-hidden size={44} strokeWidth={1.2} className="mb-5 text-muted" />
      <h2 className="text-2xl font-semibold tracking-[-0.025em]">{title}</h2>
      <p className="mt-2 max-w-md text-[17px] leading-6 text-muted">{text}</p>
      {children && <div className="mt-7">{children}</div>}
    </div>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'strong' | 'danger' | 'warn'; children: ReactNode }) {
  const tones = {
    neutral: 'bg-field text-slate',
    warn: 'bg-warn-tint text-warn',
    brand: 'bg-brand-tint text-brand',
    strong: 'bg-brand text-on-brand',
    danger: 'bg-danger-tint text-danger',
  };
  return <span className={`inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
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
export function Initial({ name, className = 'size-10 rounded-full bg-field text-slate' }: { name: string; className?: string }) {
  return <span aria-hidden className={`grid shrink-0 place-items-center text-sm font-semibold uppercase ${className}`}>{[...name.trim()][0] ?? '?'}</span>;
}

/** Keeps the page's shape while its data is on the way. */
export function Skeleton({ label, rows = 5 }: { label: string; rows?: number }) {
  return (
    <div role="status" data-loading className="card overflow-hidden py-2">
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

export const backClass = 'group -mb-2 inline-flex items-center gap-1.5 self-start rounded-lg py-1 text-[15px] text-brand';
export function BackArrow() {
  return <ArrowLeft aria-hidden size={16} className="transition-transform group-hover:-translate-x-0.5" />;
}

export { HumanCheck } from './human-check';
export { Stars } from './stars';
export { Mark, Wordmark } from './mark';
export { THEME_SCRIPT, useTheme, type Theme } from './theme';
