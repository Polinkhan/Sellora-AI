import type { OrderStatus } from '@sellora/shared';
import type { ComponentProps, ReactNode } from 'react';

export const inputClass =
  'h-11 w-full rounded-xl border border-line bg-white px-3.5 text-base font-normal text-ink outline-none placeholder:text-muted focus:border-brand';

const BUTTONS = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'border border-line bg-white text-ink hover:border-ink',
  danger: 'border border-line bg-white text-danger hover:border-danger',
};

export function buttonClass(kind: keyof typeof BUTTONS = 'primary') {
  return `inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${BUTTONS[kind]}`;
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

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
      {title && <h2 className="text-base font-bold">{title}</h2>}
      {children}
    </section>
  );
}

export function PageHeader({ title, note, children }: { title: string; note?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {note && <p className="mt-1 text-sm text-muted">{note}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-sm font-medium text-danger">
      {children}
    </p>
  );
}

export function Empty({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-white px-6 py-14 text-center">
      <h2 className="text-lg font-bold">{title}</h2>
      <p className="max-w-sm text-sm text-slate">{text}</p>
      {children && <div className="mt-3">{children}</div>}
    </div>
  );
}

export const ORDER_LABELS: Record<OrderStatus, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'With courier',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'brand' | 'strong' | 'danger'; children: ReactNode }) {
  const tones = {
    neutral: 'bg-paper text-slate',
    brand: 'bg-brand-tint text-brand',
    strong: 'bg-brand text-white',
    danger: 'bg-danger-tint text-danger',
  };
  return <span className={`inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${tones[tone]}`}>{children}</span>;
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  const tone = status === 'new' ? 'strong' : status === 'returned' || status === 'cancelled' ? 'danger' : status === 'delivered' ? 'brand' : 'neutral';
  return <Badge tone={tone}>{ORDER_LABELS[status]}</Badge>;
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
