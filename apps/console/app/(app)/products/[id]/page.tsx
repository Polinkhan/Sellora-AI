'use client';

import { useParams } from 'next/navigation';
import { ProductForm } from '@/components/product-form';
import { ErrorNote, Skeleton } from '@/components/ui';
import type { Product } from '@/lib/api';
import { useShopData } from '@/lib/shop';
import { useT } from '@/lib/i18n';

export default function EditProductPage() {
  const t = useT();
  const { id } = useParams<{ id: string }>();
  const { data, setData, error } = useShopData<Product>(`/products/${id}`);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <Skeleton label={t('Loading product…')} />;
  return <ProductForm product={data} onSaved={setData} />;
}
