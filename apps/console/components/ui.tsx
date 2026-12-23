import type { OrderStatus } from '@sellora/shared';
import { Badge } from '@sellora/ui';

export * from '@sellora/ui';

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
  const tone = status === 'new' ? 'strong' : status === 'returned' || status === 'cancelled' ? 'danger' : status === 'delivered' ? 'brand' : 'neutral';
  return <Badge tone={tone}>{ORDER_LABELS[status]}</Badge>;
}
