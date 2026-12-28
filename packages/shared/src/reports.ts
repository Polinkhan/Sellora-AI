import { z } from 'zod';

/** Where a visitor came from. `messenger` and `whatsapp` are links our own messages carry. */
export const VISIT_SOURCES = ['facebook', 'messenger', 'whatsapp', 'search', 'other', 'direct'] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];
export const SOURCE_NAMES: Record<VisitSource, string> = {
  facebook: 'Facebook',
  messenger: 'Messenger',
  whatsapp: 'WhatsApp',
  search: 'Search',
  other: 'Other websites',
  direct: 'Typed or unknown',
};

/** Reads the source from the address and the page before. Nothing else about the visitor is looked at. */
export function visitSource(url: string, referrer: string): VisitSource {
  const host = (s: string) => /^https?:\/\/([^/:?#]+)/i.exec(s)?.[1]?.toLowerCase() ?? '';
  const query = new Map<string, string | undefined>((url.split('?')[1]?.split('#')[0] ?? '').split('&').map((part) => part.split('=', 2) as [string, string | undefined]));
  const from = host(referrer);
  const said = (query.get('utm_source') ?? '').toLowerCase();
  if (query.get('ref') === MESSENGER_REF || /messenger/.test(said) || /(^|\.)messenger\.com$/.test(from)) return 'messenger';
  if (/whatsapp/.test(said) || /(^|\.)(whatsapp\.com|wa\.me)$/.test(from)) return 'whatsapp';
  if (query.has('fbclid') || /^(fb|facebook|ig|instagram)/.test(said) || /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com)$/.test(from)) return 'facebook';
  if (/(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com)$/.test(from)) return 'search';
  if (from && from !== host(url)) return 'other';
  return 'direct';
}
/** The `ref` in links our Messenger answers carry. Posts have codes of 7 letters, campaigns of 8. */
export const MESSENGER_REF = 'chat';

export const countVisitSchema = z.object({
  /** The product whose own page it is. */
  slug: z.string().max(200).nullable().default(null),
  source: z.enum(VISIT_SOURCES).default('direct'),
  /** The post's code, the first time today that this browser came through its link. */
  ref: z.string().regex(/^[\w-]{0,20}$/).default(''),
  /** This browser's first page today. */
  first: z.boolean().default(false),
  /** Not a view: the buyer began to fill in the order form. */
  start: z.boolean().default(false),
});
export type CountVisitInput = z.infer<typeof countVisitSchema>;

export const REPORT_DAYS = [7, 30, 90] as const;
export const reportRangeSchema = z.object({ days: z.coerce.number().refine((n): n is (typeof REPORT_DAYS)[number] => (REPORT_DAYS as readonly number[]).includes(n), 'Choose 7, 30 or 90 days.').default(30) });
export type ReportRangeInput = z.infer<typeof reportRangeSchema>;

type Totals = { visitors: number; starts: number; orders: number; shopOrders: number; sales: number };
export type Report =
  | { inPlan: false }
  | {
      inPlan: true;
      /** First and last day, as 2026-12-23. */
      from: string;
      to: string;
      now: Totals;
      before: Totals;
      days: { day: string; visitors: number; orders: number; sales: number }[];
      sources: { source: VisitSource; visitors: number }[];
      products: { id: string; name: string; views: number; sold: number; sales: number }[];
      posts: { id: string; name: string; visits: number; orders: number; sales: number }[];
      districts: { district: string; delivered: number; returned: number }[];
      /** Orders of the period that are finished. What stays: products + delivery - discounts - cost - courier. */
      money: {
        delivered: number;
        returned: number;
        products: number;
        /** Paid by buyers for delivery. */
        delivery: number;
        discounts: number;
        cost: number;
        /** Fees the couriers told us, returned parcels included. */
        courier: number;
        /** Pieces sold without a known cost. Until there are none, the profit is too high. */
        unknown: number;
      };
      /** Orders from the shop by hour of the day in Dhaka, 0 to 23. */
      hours: number[];
      buyers: { first: number; again: number };
    };

export const profitOf = (m: Extract<Report, { inPlan: true }>['money']) => m.products + m.delivery - m.discounts - m.cost - m.courier;

/** The busiest hour to order, or 8 in the evening when there are too few orders to tell. */
export function bestHour(hours: number[], enough = 30): { hour: number; known: boolean } {
  const total = hours.reduce((a, b) => a + b, 0);
  if (total < enough) return { hour: 20, known: false };
  // Two hours together, so one lucky hour doesn't decide.
  const pair = hours.map((n, h) => n + (hours[(h + 1) % 24] ?? 0));
  return { hour: pair.indexOf(Math.max(...pair)), known: true };
}
