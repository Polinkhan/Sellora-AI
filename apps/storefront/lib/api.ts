import type { DeliveryRules, Language, PageSpec, Theme } from '@sellora/shared';
import { cache } from 'react';

export type Shop = {
  name: string;
  subdomain: string;
  /** The address search engines should show: the shop's own domain, if it has one. */
  url: string;
  category: string;
  language: Language;
  contactPhone: string | null;
  delivery: DeliveryRules;
  theme: Theme;
  hasCart: boolean;
  /** Only those with something to buy. */
  categories: { name: string; slug: string }[];
  /** Phone numbers are saved while buyers type, so the shop can call them. */
  savesIncomplete: boolean;
  /** Order news goes out on WhatsApp. */
  messagesBuyers: boolean;
  /** The order form asks whether the buyer wants offers on WhatsApp. */
  asksOffers: boolean;
  /** The shop has a promo code that works now. */
  hasPromo: boolean;
  /** The order form checks that a person fills it in. */
  checksBuyers: boolean;
  about: string;
  address: string;
  facebookUrl: string;
  returnPolicy: string;
  /** Empty without a Facebook Pixel. */
  pixelId: string;
  /** Empty without a WhatsApp button. */
  whatsappNumber: string;
};

export type Image = { id: string; url: string; thumbUrl: string; width: number; height: number };
export type Images = Record<string, Image>;

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  comparePrice: number | null;
  /** Slug of its category. */
  category: string | null;
  images: Image[];
  variants: { id: string; name: string; price: number; maxQuantity: number }[];
  maxQuantity: number;
  /** Null before the first review. */
  rating: { average: number; count: number } | null;
  /** The newest ones. Only on the product's own page. */
  reviews?: { id: string; name: string; rating: number; text: string; reply: string; createdAt: string }[];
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
export type ProductPage = { products: Product[]; total: number; pages: number };
export const getProducts = cache(async (shop: string, query = ''): Promise<ProductPage> => (await get<ProductPage>(`${encodeURIComponent(shop)}/products${query && `?${query}`}`)) ?? { products: [], total: 0, pages: 1 });
/** The links of every product, for the sitemap. */
export const getProductLinks = async (shop: string) => (await get<string[]>(`${encodeURIComponent(shop)}/product-links`)) ?? [];
export const getProduct = cache((shop: string, slug: string) =>
  get<Product>(`${encodeURIComponent(shop)}/products/${encodeURIComponent(slug)}`),
);

/** The seller's published page. A null spec means the standard page. Leave out the slug for the home page. */
export const getPage = cache(async (shop: string, slug?: string) => {
  const path = slug === undefined ? 'home' : `products/${encodeURIComponent(slug)}`;
  const page = await get<{ spec: PageSpec | null; images: Images }>(`${encodeURIComponent(shop)}/pages/${path}`);
  return page ?? { spec: null, images: {} };
});
