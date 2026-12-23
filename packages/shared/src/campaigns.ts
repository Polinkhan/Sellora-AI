import { z } from 'zod';
import { fillTemplate } from './messaging';
import type { Language } from './schemas';

/* WhatsApp messages about offers, to buyers who asked for them */

export const CAMPAIGN_KINDS = ['new', 'offer', 'back'] as const;
export type CampaignKind = (typeof CAMPAIGN_KINDS)[number];

/** Raise after changing a text, as with order messages: Meta has to approve the new one. */
const VERSION = 1;
/**
 * Values: buyer, shop, what it is about, link. Every text ends with how to stop.
 * Meta refuses texts that begin or end with a value.
 */
export const CAMPAIGN_TEXT: Record<CampaignKind, Record<Language, string>> = {
  new: {
    en: 'Hello {{1}}, there is something new at {{2}}: {{3}}. See it here: {{4}}\n\nYou get this because you asked for our offers. Write STOP to get no more.',
    bn: 'প্রিয় {{1}}, {{2}} শপে নতুন এসেছে: {{3}}। দেখুন এখানে: {{4}}\n\nআপনি অফার জানতে চেয়েছিলেন, তাই এই মেসেজ। আর না চাইলে "বন্ধ" লিখুন।',
  },
  offer: {
    en: 'Hello {{1}}, an offer from {{2}}: {{3}}. Order here: {{4}}\n\nYou get this because you asked for our offers. Write STOP to get no more.',
    bn: 'প্রিয় {{1}}, {{2}} শপের অফার: {{3}}। অর্ডার করুন এখানে: {{4}}\n\nআপনি অফার জানতে চেয়েছিলেন, তাই এই মেসেজ। আর না চাইলে "বন্ধ" লিখুন।',
  },
  back: {
    en: 'Hello {{1}}, thank you for shopping at {{2}} before. {{3}}. Have a look: {{4}}\n\nYou get this because you asked for our offers. Write STOP to get no more.',
    bn: 'প্রিয় {{1}}, আগে {{2}} থেকে কেনাকাটার জন্য ধন্যবাদ। {{3}}। দেখে নিন: {{4}}\n\nআপনি অফার জানতে চেয়েছিলেন, তাই এই মেসেজ। আর না চাইলে "বন্ধ" লিখুন।',
  },
};
export const CAMPAIGN_NAMES: Record<CampaignKind, string> = { new: 'New product', offer: 'Offer', back: 'We miss you' };
/** What goes in place of {{3}} when the seller leaves it to us. */
export const BACK_TEXT: Record<Language, string> = { en: 'We have new things for you', bn: 'আপনার জন্য নতুন কিছু এনেছি' };
export const campaignTemplate = (kind: CampaignKind) => `sellora_campaign_${kind}_v${VERSION}`;
export const campaignMessage = (kind: CampaignKind, language: Language, values: string[]) => fillTemplate(CAMPAIGN_TEXT[kind][language], values);

/** The button under each message, and what it sends back. */
export const STOP_BUTTON: Record<Language, string> = { en: 'Stop offers', bn: 'অফার বন্ধ করুন' };
export const STOP_PAYLOAD = 'stop-offers';
export const isStop = (text: string) => /^\s*(stop|stop offers|unsubscribe|bondho|off|বন্ধ|বন্ধ করুন|বন্ধ করেন|স্টপ|অফার বন্ধ করুন)\s*[.!।]*\s*$/i.test(text);
export const STOPPED_TEXT: Record<Language, string> = {
  en: 'You will get no more offers from us. News about your orders still comes.',
  bn: 'আপনি আর অফারের মেসেজ পাবেন না। আপনার অর্ডারের খবর আগের মতোই পাবেন।',
};

/** One buyer gets at most one campaign in this many days. */
export const CAMPAIGN_GAP_DAYS = 7;
/** Messages go out between these hours in Dhaka. */
export const CAMPAIGN_HOURS = { from: 9, to: 21 } as const;
export const MAX_RECIPIENTS = 5000;
/** Meta lets a new number start this many conversations a day. The limit grows by itself. */
export const NEW_NUMBER_LIMIT = 250;

export const inCampaignHours = (at: Date) => {
  const hour = new Date(at.getTime() + 6 * 60 * 60_000).getUTCHours();
  return hour >= CAMPAIGN_HOURS.from && hour < CAMPAIGN_HOURS.to;
};

export const QUIET_DAYS = [30, 60, 90] as const;
export const audienceSchema = z
  .object({
    who: z.enum(['all', 'quiet', 'product']),
    /** quiet: no order for this many days. */
    days: z.coerce.number().refine((n) => (QUIET_DAYS as readonly number[]).includes(n), 'Choose 30, 60 or 90 days.').default(60),
    /** product: everyone who bought it. */
    boughtId: z.string().max(40).default(''),
  })
  .refine((a) => a.who !== 'product' || a.boughtId, { message: 'Choose a product.', path: ['boughtId'] });
export type Audience = z.infer<typeof audienceSchema>;

export const createCampaignSchema = z
  .object({
    requestId: z.string().uuid(),
    kind: z.enum(CAMPAIGN_KINDS),
    /** The product it links to. Empty = the shop's front page. */
    productId: z.string().max(40).default(''),
    /** The offer, or a sentence for buyers who were away. */
    text: z.string().trim().max(160, 'Keep it under 160 characters.').transform((s) => s.replace(/\s+/g, ' ').replace(/[.।!\s]+$/, '')).default(''),
    audience: audienceSchema,
    /** Null = as soon as possible. */
    at: z.string().datetime({ offset: true }).nullable().default(null),
  })
  .refine((c) => c.kind !== 'new' || c.productId, { message: 'Choose the new product.', path: ['productId'] })
  .refine((c) => c.kind !== 'offer' || c.text.length >= 5, { message: 'Write the offer.', path: ['text'] })
  .refine((c) => !/https?:|www\./i.test(c.text), { message: 'Leave links out. The link is added for you.', path: ['text'] });
export type CreateCampaignInput = z.infer<typeof createCampaignSchema>;

export type CampaignStatus = 'scheduled' | 'sending' | 'done' | 'cancelled' | 'stopped';
export type CampaignView = {
  id: string;
  kind: CampaignKind;
  status: CampaignStatus;
  message: string;
  sendAt: string;
  /** Why it stopped. */
  problem: string | null;
  recipients: number;
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  visits: number;
  orders: number;
  sales: number;
  /** Buyers who asked for no more offers within a week of it. */
  stops: number;
};
export type Campaigns = {
  inPlan: boolean;
  connected: boolean;
  problem: string | null;
  /** Buyers who want offers and may get one now or later. */
  wanting: number;
  language: Language;
  shopName: string;
  /** Kinds whose text Meta approved. */
  approved: CampaignKind[];
  campaigns: CampaignView[];
};
