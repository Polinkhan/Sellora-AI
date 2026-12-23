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

export const requestOtpSchema = z.object({
  phone: phoneSchema,
  /** From Cloudflare Turnstile, when it is on. */
  human: z.string().max(3000).default(''),
});

export const verifyOtpSchema = z.object({
  phone: phoneSchema,
  code: z.string().regex(/^\d{6}$/, 'The code has 6 digits.'),
});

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
