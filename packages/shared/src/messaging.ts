import { z } from 'zod';
import type { Language } from './schemas';

/* WhatsApp messages about orders */

/** What a buyer can be told. `ask` waits for an answer before the parcel is booked. */
export const ORDER_MESSAGES = ['ask', 'confirmed', 'shipped', 'delivered'] as const;
export type OrderMessage = (typeof ORDER_MESSAGES)[number];

type Text = { body: string; buttons?: [string, string] };
/**
 * Meta approves these word for word, per shop and language. After changing one, raise VERSION:
 * the new text goes to Meta for approval, and the old one stays usable until then.
 * {{1}} and so on are filled in when sending, in the order of ORDER_MESSAGE_VALUES.
 */
const VERSION = 1;
export const ORDER_MESSAGE_TEXT: Record<OrderMessage, Record<Language, Text>> = {
  ask: {
    en: {
      body: 'Hello {{1}}, thank you for ordering from {{2}}. Order {{3}}: {{4}}. You pay {{5}} when it arrives. Please confirm, so we can send it.',
      buttons: ['Confirm order', 'Cancel order'],
    },
    bn: {
      body: 'প্রিয় {{1}}, {{2}} থেকে অর্ডার করার জন্য ধন্যবাদ। অর্ডার {{3}}: {{4}}। পণ্য হাতে পেয়ে {{5}} দেবেন। আমরা পাঠানোর আগে অর্ডারটি নিশ্চিত করুন।',
      buttons: ['অর্ডার নিশ্চিত করুন', 'অর্ডার বাতিল করুন'],
    },
  },
  confirmed: {
    en: { body: 'Hello {{1}}, your order {{2}} from {{3}} is confirmed. You pay {{4}} when it arrives.' },
    bn: { body: 'প্রিয় {{1}}, আপনার অর্ডার {{2}} নিশ্চিত হয়েছে। দোকান: {{3}}। পণ্য হাতে পেয়ে {{4}} দেবেন।' },
  },
  shipped: {
    en: { body: 'Hello {{1}}, your order {{2}} from {{3}} is on its way with {{4}}. Please keep {{5}} ready. Questions? Call {{6}}.' },
    bn: { body: 'প্রিয় {{1}}, আপনার অর্ডার {{2}} পাঠানো হয়েছে। দোকান: {{3}}, কুরিয়ার: {{4}}। অনুগ্রহ করে {{5}} হাতে রাখুন। কোনো প্রশ্ন থাকলে {{6}} নম্বরে কল করুন।' },
  },
  delivered: {
    en: { body: 'Hello {{1}}, your order {{2}} from {{3}} was delivered. Thank you for shopping with us.' },
    bn: { body: 'প্রিয় {{1}}, আপনার অর্ডার {{2}} পৌঁছে গেছে। {{3}} থেকে কেনাকাটার জন্য ধন্যবাদ।' },
  },
};
export const templateName = (message: OrderMessage) => `sellora_order_${message}_v${VERSION}`;

export const fillTemplate = (body: string, values: string[]) => body.replace(/\{\{(\d+)\}\}/g, (_, n: string) => values[Number(n) - 1] ?? '');

/** The answers a WhatsApp button sends back. */
export const orderAnswer = (answer: 'confirm' | 'cancel', orderId: string) => `${answer}:${orderId}`;
export const readOrderAnswer = (payload: string) => {
  const m = /^(confirm|cancel):([a-z0-9]{10,40})$/.exec(payload);
  return m && { answer: m[1] as 'confirm' | 'cancel', orderId: m[2]! };
};

export const whatsappSettingsSchema = z.object({
  /** Which new orders get the confirm button. */
  ask: z.enum(['off', 'risky', 'all']).default('risky'),
  confirmed: z.boolean().default(false),
  shipped: z.boolean().default(true),
  delivered: z.boolean().default(false),
});
export type WhatsappSettings = z.infer<typeof whatsappSettingsSchema>;

/**
 * What Meta charges the seller per delivered message to Bangladesh, in US dollars. An estimate for the
 * console, from partner price lists of October 2026. Meta changes prices each quarter.
 */
export const WHATSAPP_RATES = { utility: 0.0043, marketing: 0.084, asOf: '2026-10' } as const;
/** Free text replies are free up to here each month, then cost the utility rate. */
export const FREE_REPLIES = 1000;
/** After a buyer's message, free text can be sent for this long. Later, only approved templates. */
export const REPLY_WINDOW_MS = 24 * 60 * 60_000;

/** Messages per order with these settings. `risky` is the share of orders that get the question. */
export function messagesPerOrder(s: WhatsappSettings, risky = 0.25): number {
  return (s.ask === 'all' ? 1 : s.ask === 'risky' ? risky : 0) + Number(s.confirmed) + Number(s.shipped) + Number(s.delivered);
}

/* Connecting */

export const finishFacebookSchema = z.object({ code: z.string().min(1).max(2000), state: z.string().min(1).max(1000) });
export const connectPagesSchema = z.object({ ticket: z.string().min(1).max(60_000), pageIds: z.array(z.string().regex(/^[\w-]{1,40}$/)).min(1, 'Choose a page.').max(25) });
export const connectWhatsappSchema = z.object({
  code: z.string().min(1).max(2000),
  phoneNumberId: z.string().regex(/^[\w-]{1,60}$/),
  businessId: z.string().regex(/^[\w-]{1,60}$/),
});
export type FinishFacebookInput = z.infer<typeof finishFacebookSchema>;
export type ConnectPagesInput = z.infer<typeof connectPagesSchema>;
export type ConnectWhatsappInput = z.infer<typeof connectWhatsappSchema>;

/* Publishing and replying */

export const MAX_SCHEDULE_DAYS = 60;
export const publishPostSchema = z.object({
  channelId: z.string().min(1).max(40),
  /** Null = now. */
  at: z.string().datetime({ offset: true }).nullable().default(null),
});
export type PublishPostInput = z.infer<typeof publishPostSchema>;

export const replySchema = z.object({ text: z.string().trim().min(1, 'Write a message.').max(2000, 'Keep the message under 2,000 characters.') });
export type ReplyInput = z.infer<typeof replySchema>;

/* Boosting. The seller pays Meta directly; we only suggest an amount. */

/** A first test for one post. Amounts are paisa. */
export function boostPlan(price: number, cost: number) {
  const profit = Math.max(0, price - cost);
  // Room for returned parcels and a little left over: about half the profit may go to ads.
  const perOrder = Math.round((profit * 0.5) / 1000) * 1000;
  const daily = Math.min(100_000, Math.max(30_000, Math.round((perOrder * 2) / 5000) * 5000));
  return { profit, perOrder, daily, days: 4, total: daily * 4 };
}
