import type { DeliveryRules, Language } from '@sellora/shared';
import { cache } from 'react';

export type Shop = {
  name: string;
  subdomain: string;
  category: string;
  language: Language;
  contactPhone: string | null;
  delivery: DeliveryRules;
};

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  comparePrice: number | null;
  images: { id: string; url: string; thumbUrl: string; width: number; height: number }[];
  variants: { id: string; name: string; price: number; maxQuantity: number }[];
  maxQuantity: number;
};

const API = process.env.API_INTERNAL_URL ?? 'http://localhost:4000';

async function get<T>(path: string): Promise<T | null> {
  const res = await fetch(`${API}/v1/public/shops/${path}`, { cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storefront data request failed with ${res.status}`);
  return res.json();
}

// cache() shares one request between generateMetadata and the page.
export const getShop = cache((shop: string) => get<Shop>(encodeURIComponent(shop)));
export const getProducts = cache(async (shop: string) => (await get<Product[]>(`${encodeURIComponent(shop)}/products`)) ?? []);
export const getProduct = cache((shop: string, slug: string) =>
  get<Product>(`${encodeURIComponent(shop)}/products/${encodeURIComponent(slug)}`),
);
