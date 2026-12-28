'use client';

import type { OrderStatus } from '@sellora/shared';
import { Badge, ErrorNote as PlainErrorNote, Field as PlainField, inputClass } from '@sellora/ui';
import { ImageIcon, Search } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useT } from '@/lib/i18n';

export * from '@sellora/ui';
export { clock, dateTime, longDay, weekday } from '@/lib/i18n';

export const ORDER_LABELS: Record<OrderStatus, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  packed: 'Packed',
  shipped: 'With courier',
  delivered: 'Delivered',
  returned: 'Returned',
  cancelled: 'Cancelled',
};

/** The way of an order that goes well. */
export const ORDER_PATH = ['new', 'confirmed', 'packed', 'shipped', 'delivered'] as const satisfies OrderStatus[];

/** The status in words, with five marks that show how far the order has come. */
export function OrderBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  const step = ORDER_PATH.indexOf(status as (typeof ORDER_PATH)[number]);
  if (step < 0) return <Badge tone="danger">{t(ORDER_LABELS[status])}</Badge>;
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm font-medium">
      <span aria-hidden className="flex gap-0.5">
        {ORDER_PATH.map((s, i) => <span key={s} className={`h-3 w-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-field-strong'}`} />)}
      </span>
      <span className={status === 'delivered' ? 'text-slate' : 'text-ink'}>{t(ORDER_LABELS[status])}</span>
    </span>
  );
}

export function SearchInput({ label, className = '', ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <span className={`relative block min-w-0 ${className}`}>
      <Search aria-hidden size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={label} placeholder={label} {...props} className={`${inputClass} !rounded-full pl-11`} />
    </span>
  );
}

/** A row of filters. The chosen one is filled. */
export const tabsClass = '-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:mx-0 md:flex-wrap md:px-0';
export const tabClass = (on: boolean) =>
  `flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-[15px] transition-colors duration-200 md:max-[1380px]:px-3 md:max-[1380px]:text-sm ${on ? 'bg-ink font-medium text-paper' : 'text-slate hover:bg-field'}`;

/** What the API says is in English, so errors are translated here, in one place. */
export function ErrorNote({ children }: { children: ReactNode }) {
  const t = useT();
  return <PlainErrorNote>{typeof children === 'string' ? t(children) : children}</PlainErrorNote>;
}

export function Field({ error, ...props }: ComponentProps<typeof PlainField>) {
  const t = useT();
  return <PlainField {...props} error={error && t(error)} />;
}

/** A product's photo, or a quiet picture sign when it has none. */
export function Thumb({ src, className = 'size-12 rounded-xl' }: { src: string | null | undefined; className?: string }) {
  return (
    <span className={`relative grid shrink-0 place-items-center overflow-hidden bg-field text-muted ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
      {src ? <img src={src} alt="" loading="lazy" className="size-full object-cover" /> : <ImageIcon aria-hidden size={20} strokeWidth={1.5} />}
    </span>
  );
}

/** The heading of a card whose rows run to its edges. */
export function CardTop({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-7 items-baseline justify-between gap-4 px-5 pb-2 pt-5 sm:px-7 sm:pt-6">
      <h2 className="text-[21px] font-semibold leading-7 tracking-[-0.02em]">{title}</h2>
      {children}
    </div>
  );
}
export const rowClass = 'relative flex items-center gap-4 px-5 py-3 transition-colors hover:bg-field sm:px-7';
