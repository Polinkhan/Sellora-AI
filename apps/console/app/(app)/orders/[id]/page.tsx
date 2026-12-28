'use client';

import { useParams } from 'next/navigation';
import { OrderView } from '@/components/order-view';

export default function OrderPage() {
  return <OrderView id={useParams<{ id: string }>().id} />;
}
