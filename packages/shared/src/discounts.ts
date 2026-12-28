import { z } from 'zod';
import { MAX_PRICE } from './commerce';
import { phoneSchema } from './schemas';

export const DISCOUNT_KINDS = ['percent', 'amount', 'delivery'] as const;
export type DiscountKind = (typeof DISCOUNT_KINDS)[number];

/** Buyers type codes any way they like: "eid 10" is EID10. */
export const cleanCode = (code: string) => code.replace(/[\s-]+/g, '').toUpperCase();
const code = z.string().transform(cleanCode).pipe(z.string().regex(/^[A-Z0-9]{3,20}$/, 'Use 3 to 20 English letters and digits, like EID10.'));

const fields = z.object({
  code,
  kind: z.enum(DISCOUNT_KINDS),
  /** Whole percents, or paisa. Nothing for free delivery. */
  value: z.number().int().min(0).max(MAX_PRICE).default(0),
  minSubtotal: z.number().int().min(0).max(MAX_PRICE).default(0),
  maxUses: z.number().int().min(1, 'Enter 1 or more.').max(1_000_000).nullable().default(null),
  oncePerBuyer: z.boolean().default(true),
  /** The last day it works, in Dhaka. */
  endsOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a day.').nullable().default(null),
});
export const createDiscountSchema = fields
  .refine((d) => d.kind !== 'percent' || (d.value >= 1 && d.value <= 90), { path: ['value'], message: 'Enter 1 to 90 percent.' })
  .refine((d) => d.kind !== 'amount' || d.value >= 100, { path: ['value'], message: 'Enter an amount of at least ৳1.' });
export type CreateDiscountInput = z.infer<typeof createDiscountSchema>;
/** What a code gives never changes after buyers have seen it. Only whether it works. */
export const updateDiscountSchema = z.object({ active: z.boolean() });

export const checkDiscountSchema = z.object({ code, subtotal: z.number().int().min(0).max(2_000_000_000) });
export type CheckDiscountInput = z.infer<typeof checkDiscountSchema>;

export type Offer = { kind: DiscountKind; value: number; minSubtotal: number };

/** What the code takes off. Never more than the products cost, so delivery stays paid. */
export function discountAmount(d: Offer, subtotal: number, deliveryCharge: number): number {
  if (subtotal < d.minSubtotal) return 0;
  if (d.kind === 'delivery') return deliveryCharge;
  // Whole taka, because buyers pay the rider in cash.
  if (d.kind === 'percent') return Math.floor((subtotal * d.value) / 10_000) * 100;
  return Math.min(d.value, subtotal);
}

// Following an order, and reviews

/** The number on the receipt with the phone it was ordered from. Either alone opens nothing. */
export const trackOrderSchema = z.object({ number: z.number().int().min(1).max(1_000_000_000), phone: phoneSchema });
export type TrackOrderInput = z.infer<typeof trackOrderSchema>;

export const REVIEW_STATUSES = ['waiting', 'shown', 'hidden'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];
export const writeReviewSchema = trackOrderSchema.extend({
  productId: z.string().min(1).max(40),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().max(1000, 'Keep this under 1,000 characters.').default(''),
});
export type WriteReviewInput = z.infer<typeof writeReviewSchema>;
export const updateReviewSchema = z
  .object({ status: z.enum(['shown', 'hidden']), reply: z.string().trim().max(500, 'Keep this under 500 characters.') })
  .partial();
export type UpdateReviewInput = z.infer<typeof updateReviewSchema>;
export const listReviewsSchema = z.object({ status: z.enum(REVIEW_STATUSES).optional(), page: z.coerce.number().int().min(1).max(10_000).default(1) });
export type ListReviewsInput = z.infer<typeof listReviewsSchema>;
