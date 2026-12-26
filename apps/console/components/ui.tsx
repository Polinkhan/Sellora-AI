'use client';

import type { OrderStatus } from '@sellora/shared';
import { Badge, ErrorNote as PlainErrorNote, Field as PlainField, inputClass } from '@sellora/ui';
import { Search } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { useT } from '@/lib/i18n';

export * from '@sellora/ui';
export { dateTime, longDay } from '@/lib/i18n';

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
        {ORDER_PATH.map((s, i) => <span key={s} className={`h-3 w-1 rounded-full ${i <= step ? 'bg-brand' : 'bg-ink/12'}`} />)}
      </span>
      <span className={status === 'delivered' ? 'text-slate' : 'text-ink'}>{t(ORDER_LABELS[status])}</span>
    </span>
  );
}

export function SearchInput({ label, className = '', ...props }: ComponentProps<'input'> & { label: string }) {
  return (
    <span className={`relative block min-w-0 ${className}`}>
      <Search aria-hidden size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
      <input type="search" aria-label={label} placeholder={label} {...props} className={`${inputClass} pl-10`} />
    </span>
  );
}

/** A row of filters. The chosen one is underlined. */
export const tabsClass = '-mx-4 flex gap-1 overflow-x-auto border-b border-line px-4 [scrollbar-width:none] md:mx-0 md:px-0';
export const tabClass = (on: boolean) =>
  `relative -mb-px flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-[15px] transition-colors ${on ? 'border-brand font-semibold text-ink' : 'border-transparent font-medium text-muted hover:text-ink'}`;

/** What the API says is in English, so errors are translated here, in one place. */
export function ErrorNote({ children }: { children: ReactNode }) {
  const t = useT();
  return <PlainErrorNote>{typeof children === 'string' ? t(children) : children}</PlainErrorNote>;
}

export function Field({ error, ...props }: ComponentProps<typeof PlainField>) {
  const t = useT();
  return <PlainField {...props} error={error && t(error)} />;
}
