import { z } from 'zod';
import { normalizeBdPhone } from './phone';
import { checkSubdomain } from './subdomain';

export const SHOP_CATEGORIES = ['clothing', 'gadgets', 'beauty', 'food', 'home', 'other'] as const;
export const SELLER_TYPES = ['new', 'existing'] as const;
export const LANGUAGES = ['en', 'bn'] as const;
export const languageSchema = z.enum(LANGUAGES);

export type ShopCategory = (typeof SHOP_CATEGORIES)[number];
export type SellerType = (typeof SELLER_TYPES)[number];
export type Language = (typeof LANGUAGES)[number];

export const phoneSchema = z
  .string()
  .transform((v, ctx) => {
    const phone = normalizeBdPhone(v);
    if (!phone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter an 11-digit Bangladeshi mobile number, like 01712345678.' });
      return z.NEVER;
    }
    return phone;
  });

export const emailSchema = z.string().trim().toLowerCase().max(254, 'Enter an email address, like name@example.com.').email('Enter an email address, like name@example.com.');

/** Where a code goes. Never both, and never neither. */
export type Contact = { phone: string; email?: undefined } | { email: string; phone?: undefined };

const contactFields = { phone: phoneSchema.optional(), email: emailSchema.optional() };

function toContact({ phone, email }: { phone?: string; email?: string }, ctx: z.RefinementCtx): Contact {
  if (phone && !email) return { phone };
  if (email && !phone) return { email };
  ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: 'Enter a mobile number or an email address.' });
  return z.NEVER;
}

export const requestOtpSchema = z
  .object({
    ...contactFields,
    /** From Cloudflare Turnstile, when it is on. */
    human: z.string().max(3000).default(''),
    /** For the email. SMS are in English. */
    language: languageSchema.default('en'),
  })
  .transform(({ human, language, ...rest }, ctx) => ({ contact: toContact(rest, ctx), human, language }));

export const verifyOtpSchema = z
  .object({ ...contactFields, code: z.string().regex(/^\d{6}$/, 'The code has 6 digits.') })
  .transform(({ code, ...rest }, ctx) => ({ contact: toContact(rest, ctx), code }));

/** Hides most of an address in logs: na***@example.com. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  return `${email.slice(0, Math.min(2, at - 1))}***${email.slice(at)}`;
}

export const subdomainSchema = z
  .string()
  .trim()
  .toLowerCase()
  .superRefine((v, ctx) => {
    const problem = checkSubdomain(v);
    if (problem) ctx.addIssue({ code: z.ZodIssueCode.custom, message: SUBDOMAIN_MESSAGES[problem] });
  });

export const SUBDOMAIN_MESSAGES = {
  too_short: 'Use at least 3 letters or numbers.',
  too_long: 'Use 30 characters or fewer.',
  invalid_characters: 'Use only letters, numbers and single hyphens.',
  reserved: 'This name is reserved. Try another.',
  taken: 'Another shop already uses this name.',
} as const;

export const createShopSchema = z.object({
  name: z.string().trim().min(2, 'Shop name is too short.').max(60, 'Shop name is too long.'),
  subdomain: subdomainSchema,
  category: z.enum(SHOP_CATEGORIES),
  sellerType: z.enum(SELLER_TYPES),
  language: z.enum(LANGUAGES).default('en'),
});

export type RequestOtpInput = z.infer<typeof requestOtpSchema>;
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;
export type CreateShopInput = z.infer<typeof createShopSchema>;
