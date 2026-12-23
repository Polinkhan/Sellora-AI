'use client';

import type { OrderStatus } from '@sellora/shared';
import { Badge, ErrorNote as PlainErrorNote, Field as PlainField } from '@sellora/ui';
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

export function OrderBadge({ status }: { status: OrderStatus }) {
  const t = useT();
  const tone = status === 'new' ? 'strong' : status === 'returned' || status === 'cancelled' ? 'danger' : status === 'delivered' ? 'brand' : 'neutral';
  return <Badge tone={tone}>{t(ORDER_LABELS[status])}</Badge>;
}

/** What the API says is in English, so errors are translated here, in one place. */
export function ErrorNote({ children }: { children: ReactNode }) {
  const t = useT();
  return <PlainErrorNote>{typeof children === 'string' ? t(children) : children}</PlainErrorNote>;
}

export function Field({ error, ...props }: ComponentProps<typeof PlainField>) {
  const t = useT();
  return <PlainField {...props} error={error && t(error)} />;
}
