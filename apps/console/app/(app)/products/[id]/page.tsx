'use client';

import { useParams } from 'next/navigation';
import { ProductForm } from '@/components/product-form';
import { ErrorNote } from '@/components/ui';
import type { Product } from '@/lib/api';
import { useShopData } from '@/lib/shop';

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const { data, setData, error } = useShopData<Product>(`/products/${id}`);
  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!data) return <p className="text-slate">Loading product…</p>;
  return <ProductForm product={data} onSaved={setData} />;
}
