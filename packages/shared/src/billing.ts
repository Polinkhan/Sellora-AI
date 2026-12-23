import { z } from 'zod';
import { PLANS, PLAN_FEATURES, type Plan } from './plans';

export type BillingCycle = 'monthly' | 'yearly';
export type SubscriptionState = {
  plan: Plan;
  status: 'trial' | 'active' | 'grace' | 'expired';
  cycle: BillingCycle;
  periodStart: Date;
  periodEnd: Date;
  /** Paid for the current period, paisa. */
  paid: number;
};

/** Everything keeps working this long after the period ends. Then the shop is paused. */
export const GRACE_DAYS = 7;
/** SMS reminders go out this many days before the end. */
export const REMIND_DAYS = [7, 3] as const;
export const DAY_MS = 24 * 60 * 60_000;

export const CREDIT_TOPUP = { quantity: 100, price: 29_900, days: 90 } as const;
export const SMS_TOPUP = { quantity: 500, price: 29_900 } as const;
/** Buyers can still order a little past the plan's monthly limit, so a good day isn't lost. */
export const ORDER_LEEWAY = 1.2;

/** Adds months in Dhaka time. The 31st becomes the last day of a shorter month. */
export function addMonths(from: Date, months: number): Date {
  const offset = 6 * 60 * 60_000;
  const local = new Date(from.getTime() + offset);
  const day = local.getUTCDate();
  local.setUTCDate(1);
  local.setUTCMonth(local.getUTCMonth() + months);
  const last = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 0)).getUTCDate();
  local.setUTCDate(Math.min(day, last));
  return new Date(local.getTime() - offset);
}

/** The month in Dhaka, such as 2026-12. */
export const dhakaMonth = (at = new Date()) => new Date(at.getTime() + 6 * 60 * 60_000).toISOString().slice(0, 7);
export const dhakaMonthStart = (at = new Date()) => new Date(`${dhakaMonth(at)}-01T00:00:00+06:00`);

export type Quote =
  /** `amount` is what to pay now, after `discount`. */
  | { action: 'start' | 'renew' | 'upgrade'; amount: number; discount: number; periodStart: Date; periodEnd: Date }
  /** A smaller plan starts when the paid period is over. */
  | { action: 'later'; from: Date }
  | { action: 'none'; why: 'prepaid' | 'use_yearly' };

/** What a plan costs now, and for which period. The same rules price it, charge it and apply it. */
export function quote(sub: SubscriptionState, plan: Plan, cycle: BillingCycle, now = new Date()): Quote {
  const price = PLAN_FEATURES[plan][cycle];
  const months = cycle === 'yearly' ? 12 : 1;
  if (sub.status !== 'active') {
    // Trial days that are left are kept. Grace days were used, so they count. A paused shop starts today.
    const from = sub.status === 'trial' ? new Date(Math.max(now.getTime(), sub.periodEnd.getTime())) : sub.status === 'grace' ? sub.periodEnd : now;
    return { action: 'start', amount: price, discount: 0, periodStart: sub.status === 'trial' ? now : from, periodEnd: addMonths(from, months) };
  }
  const size = PLANS.indexOf(plan) - PLANS.indexOf(sub.plan);
  if (size < 0) return { action: 'later', from: sub.periodEnd };
  if (size === 0) {
    if (sub.periodEnd.getTime() - now.getTime() > 370 * DAY_MS) return { action: 'none', why: 'prepaid' };
    return { action: 'renew', amount: price, discount: 0, periodStart: sub.periodStart, periodEnd: addMonths(sub.periodEnd, months) };
  }
  const left = Math.max(0, sub.periodEnd.getTime() - now.getTime()) / Math.max(1, sub.periodEnd.getTime() - sub.periodStart.getTime());
  // Whole taka, in the seller's favour.
  const discount = Math.ceil((sub.paid * Math.min(1, left)) / 100) * 100;
  if (discount >= price) return { action: 'none', why: 'use_yearly' };
  return { action: 'upgrade', amount: price - discount, discount, periodStart: now, periodEnd: addMonths(now, months) };
}

const planSchema = z.enum(PLANS);
const cycleSchema = z.enum(['monthly', 'yearly']);
export const checkoutSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('subscription'), plan: planSchema, cycle: cycleSchema }),
  z.object({ kind: z.literal('credits') }),
  z.object({ kind: z.literal('sms') }),
]);
export type CheckoutInput = z.infer<typeof checkoutSchema>;
export const nextPlanSchema = z.object({ plan: planSchema.nullable() });
export type NextPlanInput = z.infer<typeof nextPlanSchema>;
