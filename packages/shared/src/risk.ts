import { z } from 'zod';
import { phoneSchema } from './schemas';
import { MAX_PRICE, MAX_QUANTITY, placeOrderSchema } from './commerce';

/**
 * How likely an order is to be fake or refused at the door. Every reason is something the
 * seller can read and check; the level only decides what to look at first.
 */
export const RISK_LEVELS = ['low', 'medium', 'high'] as const;
export type RiskLevel = (typeof RISK_LEVELS)[number];

export const RISK_REASONS = {
  blocked: { points: 100, text: 'This phone or area is on your blocklist.' },
  bot: { points: 60, text: 'A hidden field was filled in, which usually means a program sent the form.' },
  refused_here: { points: 60, text: 'This buyer has sent back at least half of their orders from your shop.' },
  refused_elsewhere: { points: 60, text: 'This phone number refuses more than half of its deliveries across Sellora shops.' },
  many_orders: { points: 40, text: 'This phone number ordered 3 or more times in 24 hours.' },
  returned_here: { points: 30, text: 'This buyer has returned an order to your shop before.' },
  mixed_elsewhere: { points: 30, text: 'This phone number has several refused deliveries across Sellora shops.' },
  duplicate: { points: 25, text: 'The same phone number ordered the same product in the last 24 hours.' },
  unchecked: { points: 25, text: 'The check that a person sent the form did not finish. A weak connection can cause this too.' },
  rushed: { points: 25, text: 'The form was filled in within a few seconds.' },
} as const;
export type RiskReason = keyof typeof RISK_REASONS;

const MEDIUM = 25;
const HIGH = 60;
/** Fewer finished orders than this say too little about a buyer. */
export const MIN_HISTORY = 3;
export const MANY_ORDERS = 3;
/** Nobody types a name, phone and address faster than this. Autofill takes a little longer too. */
export const RUSHED_MS = 3000;

export type RiskSignals = {
  blocked: boolean;
  bot: boolean;
  /** Cloudflare's check that a person sent the form was missing or failed. */
  unchecked: boolean;
  /** Milliseconds between opening and sending the form, when known. */
  elapsedMs: number | null;
  sameProductToday: boolean;
  /** Orders from this phone in this shop in the last 24 hours, this one included. */
  ordersToday: number;
  /** Finished orders from this phone in this shop. */
  here: { delivered: number; returned: number };
  /** Finished orders from this phone across all shops. */
  everywhere: { delivered: number; returned: number };
  phoneVerified: boolean;
};

export function scoreOrder(s: RiskSignals): { level: RiskLevel; reasons: RiskReason[] } {
  const reasons: RiskReason[] = [];
  if (s.blocked) reasons.push('blocked');
  if (s.bot) reasons.push('bot');
  const finishedHere = s.here.delivered + s.here.returned;
  if (s.here.returned >= 2 && s.here.returned >= s.here.delivered) reasons.push('refused_here');
  else if (s.here.returned > 0 && s.here.returned / finishedHere >= 0.34) reasons.push('returned_here');
  const rate = successRate(s.everywhere);
  if (rate !== null && rate < 50) reasons.push('refused_elsewhere');
  else if (rate !== null && rate < 70) reasons.push('mixed_elsewhere');
  if (s.ordersToday >= MANY_ORDERS) reasons.push('many_orders');
  if (s.sameProductToday) reasons.push('duplicate');
  if (s.unchecked) reasons.push('unchecked');
  if (s.elapsedMs !== null && s.elapsedMs < RUSHED_MS) reasons.push('rushed');

  let score = reasons.reduce((n, r) => n + RISK_REASONS[r].points, 0);
  // A buyer who keeps accepting parcels from this shop, or proved the phone is theirs, gets some credit.
  if (s.here.delivered >= 2 && s.here.returned === 0) score -= 25;
  if (s.phoneVerified) score -= 25;
  const level = s.blocked || score >= HIGH ? 'high' : score >= MEDIUM ? 'medium' : 'low';
  return { level, reasons };
}

/** Percent of finished orders that were accepted, or null with too little history. */
export function successRate({ delivered, returned }: { delivered: number; returned: number }): number | null {
  const total = delivered + returned;
  return total < MIN_HISTORY ? null : Math.round((delivered / total) * 100);
}

// Each shop's rules

export const VERIFY_MODES = ['off', 'risky', 'all'] as const;
export type VerifyMode = (typeof VERIFY_MODES)[number];
export const BLOCK_ACTIONS = ['refuse', 'hold'] as const;
export type BlockAction = (typeof BLOCK_ACTIONS)[number];

export const orderRulesSchema = z
  .object({
    /** When buyers must confirm their phone with a code sent by SMS. */
    verifyMode: z.enum(VERIFY_MODES),
    /** With "risky", orders from this amount up need a code too. */
    verifyAbove: z.number().int().min(100).max(MAX_PRICE).nullable(),
    /** Most items one storefront order may have. */
    maxPerOrder: z.number().int().min(1, 'Allow at least 1 item.').max(400).nullable(),
    blockAction: z.enum(BLOCK_ACTIONS),
    saveIncomplete: z.boolean(),
  })
  .partial();
export type OrderRulesInput = z.infer<typeof orderRulesSchema>;
export type OrderRules = Required<OrderRulesInput>;

export function needsCode(rules: Pick<OrderRules, 'verifyMode' | 'verifyAbove'>, level: RiskLevel, total: number): boolean {
  if (rules.verifyMode === 'off') return false;
  return rules.verifyMode === 'all' || level !== 'low' || (rules.verifyAbove != null && total >= rules.verifyAbove);
}

export const BLOCK_KINDS = ['phone', 'district', 'area'] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

export const blockSchema = z
  .object({
    kind: z.enum(BLOCK_KINDS),
    value: z.string().trim().min(2, 'Enter what to block.').max(80),
    note: z.string().trim().max(200).default(''),
  })
  .transform((b, ctx) => {
    if (b.kind !== 'phone') return { ...b, value: b.value.toLowerCase() };
    const phone = phoneSchema.safeParse(b.value);
    if (phone.success) return { ...b, value: phone.data };
    ctx.addIssue({ code: 'custom', path: ['value'], message: phone.error.issues[0]!.message });
    return z.NEVER;
  });
export type BlockInput = z.infer<typeof blockSchema>;

/** Areas are typed freely, so "mirpur" also matches "Mirpur 10". */
export function isBlocked(
  list: readonly { kind: BlockKind; value: string }[],
  order: { phone: string; district: string; area: string },
): boolean {
  const area = order.area.toLowerCase();
  return list.some((b) =>
    b.kind === 'phone' ? b.value === order.phone : b.kind === 'district' ? b.value === order.district : area.includes(b.value),
  );
}

// What the storefront sends besides the order itself

export const storefrontOrderSchema = placeOrderSchema.extend({
  /** The SMS code, on the second try, when the shop asks for one. */
  code: z.string().regex(/^\d{6}$/).optional(),
  /** A field people never see. Anything in it came from a program. */
  extra: z.string().max(200).default(''),
  /** The answer of Cloudflare Turnstile. Without one, the order still arrives, with a note for the seller. */
  human: z.string().max(2048).catch('').default(''),
  elapsedMs: z.number().int().min(0).nullable().catch(null).default(null),
  /** The buyer ticked "send me offers on WhatsApp". */
  offers: z.boolean().catch(false).default(false),
  /** The code from the post link the buyer came through. A wrong one is ignored. */
  ref: z.string().max(20).catch('').default(''),
});
export type StorefrontOrderInput = z.infer<typeof storefrontOrderSchema>;

export const saveIncompleteSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().max(80).default(''),
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(40),
        variantId: z.string().min(1).max(40).nullable().default(null),
        quantity: z.number().int().min(1).max(MAX_QUANTITY),
      }),
    )
    .min(1)
    .max(20),
});
export type SaveIncompleteInput = z.infer<typeof saveIncompleteSchema>;
