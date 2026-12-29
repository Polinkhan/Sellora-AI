import { downloadBlob } from './download';
import type { BillingCycle, BlockKind, ConnectableCourier, Courier, DiscountKind, Language, OrderRules, OrderStatus, PageKind, PageSpec, Plan, ProductStatus, ReviewStatus, RiskLevel, ShipmentStatus, StaffRole } from '@sellora/shared';

export const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export type ShopSummary = {
  id: string;
  name: string;
  subdomain: string;
  /** Where buyers find it: its own domain, or our subdomain. */
  url: string;
  category: string;
  role: string;
  plan: string | null;
  subscriptionStatus: 'trial' | 'active' | 'grace' | 'expired' | null;
  periodEnd: string | null;
  suspended: boolean;
  /** Closed by its owner. Everything is deleted at this time. */
  deleteAt: string | null;
  credits: number;
};

export type ShopSettings = {
  name: string;
  language: Language;
  contactPhone: string | null;
  deliveryInside: number;
  deliveryOutside: number;
  freeDeliveryMin: number | null;
  about: string;
  address: string;
  facebookUrl: string;
  returnPolicy: string;
  pixelId: string;
  whatsappNumber: string;
  advanceText: string;
};

export type Image = { id: string; url: string; thumbUrl: string; width: number; height: number };

export type Product = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  comparePrice: number | null;
  /** What one costs the shop. Always null for people who only handle orders. */
  cost: number | null;
  stock: number | null;
  status: ProductStatus;
  categoryId: string | null;
  category: string | null;
  images: Image[];
  variants: { id: string; name: string; price: number | null; stock: number | null }[];
};

export type Category = { id: string; name: string; slug: string; products: number };

export type Shipment = {
  id: string;
  provider: Courier;
  courier: string;
  status: ShipmentStatus;
  trackingCode: string | null;
  trackingUrl: string | null;
  cod: number;
  charge: number | null;
  courierStatus: string | null;
  problem: string | null;
  createdAt: string;
  updatedAt: string;
};

export type Couriers = {
  available: ConnectableCourier[];
  accounts: {
    provider: ConnectableCourier;
    isDefault: boolean;
    stores: { id: string; name: string }[];
    storeId: string | null;
    needsArea: boolean;
    problem: string | null;
  }[];
};

export type PrintData = {
  shop: { name: string; phone: string | null };
  orders: {
    id: string;
    number: number;
    createdAt: string;
    name: string;
    phone: string;
    address: string;
    area: string;
    district: string;
    note: string;
    subtotal: number;
    deliveryCharge: number;
    discount: number;
    total: number;
    advancePaid: number;
    items: { name: string; variantName: string | null; unitPrice: number; quantity: number }[];
    shipment: Shipment | null;
  }[];
};

export type OrderRow = {
  id: string;
  /** Of the first product that still has one. */
  photo: string | null;
  number: number;
  status: OrderStatus;
  source: 'storefront' | 'manual' | 'messenger';
  name: string;
  phone: string;
  district: string;
  total: number;
  riskLevel: RiskLevel;
  riskFlags: string[];
  phoneVerified: boolean;
  createdAt: string;
  shipment: Shipment | null;
  summary: { name: string; variantName: string | null; quantity: number }[];
};

export type OrderPage = {
  orders: OrderRow[];
  total: number;
  page: number;
  pages: number;
  counts: Partial<Record<OrderStatus, number>>;
  notBooked: number;
  toCheck: number;
};

export type OrderChecks = {
  rules: OrderRules;
  blocklist: { id: string; kind: BlockKind; value: string; note: string }[];
  smsReady: boolean;
};

export type IncompleteOrder = {
  id: string;
  phone: string;
  name: string;
  calledAt: string | null;
  lastSeenAt: string;
  items: { productId: string; variantId: string | null; name: string; variantName: string | null; unitPrice: number; quantity: number }[];
};

export type OrderDetail = Omit<OrderRow, 'summary' | 'shipment'> & {
  shipments: Shipment[];
  advancePaid: number;
  address: string;
  area: string;
  note: string;
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  /** Null when the seller took it off by hand. */
  discountCode: string | null;
  items: { id: string; name: string; variantName: string | null; unitPrice: number; quantity: number; photo: string | null }[];
  /** The post whose link brought the buyer. */
  post: { id: string; name: string | null } | null;
  events: { id: string; status: OrderStatus; note: string; createdAt: string }[];
  /** Percent of this phone's deliveries accepted across all shops. Null with too little history. */
  successRate: number | null;
  customer: { otherOrders: number; delivered: number; returned: number; cancelled: number };
};

export type Overview = {
  newOrders: number;
  toShip: number;
  ordersToday: number;
  salesToday: number;
  activeProducts: number;
  toCheck: number;
  incomplete: number;
  notBooked: number;
  /** Written by buyers and not read yet. */
  reviews: number;
  days: { day: string; orders: number; sales: number }[];
  recent: { id: string; number: number; status: OrderStatus; name: string; total: number; riskLevel: 'low' | 'medium' | 'high'; createdAt: string; items: { name: string; quantity: number }[]; photo: string | null }[];
  salesBefore: number;
  best: { id: string; name: string; sold: number; sales: number; photo: string | null }[];
  low: { id: string; name: string; option: string | null; stock: number; photo: string | null }[];
  ended: { delivered: number; returned: number };
  done: { product: boolean; design: boolean; facebook: boolean; courier: boolean; order: boolean };
};

export type Discount = {
  id: string;
  code: string;
  kind: DiscountKind;
  value: number;
  minSubtotal: number;
  maxUses: number | null;
  oncePerBuyer: boolean;
  active: boolean;
  /** The last day it works, as 2026-12-29. */
  endsOn: string | null;
  over: boolean;
  orders: number;
  sales: number;
  given: number;
};

export type Review = { id: string; productId: string; orderId: string; orderNumber: number; product: string; photo: string | null; name: string; rating: number; text: string; reply: string; status: ReviewStatus; createdAt: string };
export type ReviewPage = { reviews: Review[]; page: number; pages: number; counts: Partial<Record<ReviewStatus, number>>; average: number | null };

export type CustomerPage = {
  customers: { id: string; name: string; phone: string; orders: number; delivered: number; returned: number; spent: number; lastOrderAt: string }[];
  total: number;
  page: number;
  pages: number;
};

export type CustomerDetail = {
  id: string;
  name: string;
  phone: string;
  since: string;
  offers: 'yes' | 'stopped' | 'no';
  delivered: number;
  returned: number;
  spent: number;
  address: { address: string; area: string; district: string } | null;
  orders: { id: string; number: number; status: OrderStatus; total: number; createdAt: string; items: string }[];
};

export type Staff = {
  members: { id: string; name: string | null; phone: string | null; email: string | null; role: string }[];
  invites: { id: string; phone: string; role: StaffRole; expiresAt: string }[];
};

export type Invite = { id: string; shopName: string; role: string };

export type PageState = { key: string; hasDraft: boolean; publishedAt: string | null };

export type PageList = {
  home: PageState;
  products: (PageState & { name: string; status: ProductStatus; thumbUrl: string | null })[];
};

export type Images = Record<string, Image>;

export type EditorPage = {
  kind: PageKind;
  spec: PageSpec;
  hasDraft: boolean;
  publishedAt: string | null;
  images: Images;
  /** A page the AI wrote or is writing, not yet taken by the seller. */
  aiJobId: string | null;
  /** Passed to the preview as it is. */
  preview: { shop: unknown; products: unknown[]; product: { name: string; images: Image[] } | null };
};

export type Payment = {
  id: string;
  number: number;
  kind: 'subscription' | 'credits' | 'sms';
  status: 'pending' | 'paid' | 'failed' | 'cancelled' | 'review' | 'refunded';
  title: string;
  amount: number;
  discount: number;
  method: string | null;
  reference: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  paidAt: string | null;
  createdAt: string;
};
export type Quote = { action: 'start' | 'renew' | 'upgrade'; amount: number; discount: number; periodEnd: string } | { action: 'later'; from: string } | { action: 'none'; why: 'prepaid' | 'use_yearly' };
export type Billing = {
  ready: boolean;
  plan: Plan;
  status: 'trial' | 'active' | 'grace' | 'expired';
  cycle: BillingCycle;
  periodEnd: string;
  pausesAt: string;
  nextPlan: Plan | null;
  covered: boolean;
  usage: Record<'orders' | 'products' | 'staff', { used: number; limit: number | null }> & { sms: { used: number; limit: number; extra: number } | null };
  quotes: Record<Plan, Record<BillingCycle, Quote>> | null;
  payments: Payment[];
};

export type PageVersion = { id: string; createdAt: string; live: boolean };

export function errorMessage(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Could not reach Sellora AI. Check your connection.';
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}

/** Messages per form field, or null when the error isn't about a field. */
export function fieldErrors(e: unknown): Record<string, string> | null {
  return e instanceof ApiError && e.fields.length ? Object.fromEntries(e.fields.map((f) => [f.field, f.message])) : null;
}

/** Calls the Sellora API with the session cookie and turns error bodies into readable messages. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/v1${path}`, {
    ...init,
    credentials: 'include',
    // The browser sets the right header itself for file uploads.
    headers: init.body instanceof FormData ? init.headers : { 'Content-Type': 'application/json', ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fields = Array.isArray(body.fields) ? body.fields : [];
    const message = fields[0]?.message ?? body.message ?? 'Something went wrong. Try again.';
    throw new ApiError(res.status, typeof message === 'string' ? message : 'Something went wrong.', fields);
  }
  return body as T;
}

/** Fetches a file the API makes and saves it on the seller's device. */
export async function downloadFrom(path: string, name: string): Promise<void> {
  const res = await fetch(`${API}/v1${path}`, { credentials: 'include' });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.message ?? 'Something went wrong. Try again.');
  }
  downloadBlob(name, await res.blob());
}

/** A page of the public website, in the reader's language. */
export function siteUrl(path: string, language: string): string {
  const root = process.env.NEXT_PUBLIC_STOREFRONT_ROOT_DOMAIN ?? 'localhost:3001';
  const protocol = process.env.NEXT_PUBLIC_STOREFRONT_PROTOCOL ?? 'http';
  return `${protocol}://${root}${language === 'bn' ? '/bn' : ''}${path}`;
}

export function storefrontUrl(subdomain: string): string {
  const root = process.env.NEXT_PUBLIC_STOREFRONT_ROOT_DOMAIN ?? 'localhost:3001';
  const protocol = process.env.NEXT_PUBLIC_STOREFRONT_PROTOCOL ?? 'http';
  return `${protocol}://${subdomain}.${root}`;
}
