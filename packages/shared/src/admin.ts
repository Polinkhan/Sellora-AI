import { z } from 'zod';
import { emailSchema } from './schemas';
import { phoneSchema } from './schemas';

export const REPORT_REASONS = ['fake', 'not_delivered', 'forbidden', 'copied', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_NAMES: Record<ReportReason, { en: string; bn: string }> = {
  fake: { en: 'Fake or misleading products', bn: 'নকল বা ভুল তথ্যের পণ্য' },
  not_delivered: { en: 'I paid, but nothing arrived', bn: 'টাকা দিয়েছি, পণ্য পাইনি' },
  forbidden: { en: 'Sells something forbidden or dangerous', bn: 'নিষিদ্ধ বা বিপজ্জনক কিছু বিক্রি করে' },
  copied: { en: 'Uses my photos or brand', bn: 'আমার ছবি বা ব্র্যান্ড ব্যবহার করেছে' },
  other: { en: 'Something else', bn: 'অন্য কিছু' },
};

export const reportSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  text: z.string().trim().min(10, 'Tell us a little more').max(2000),
  phone: z.union([phoneSchema, z.literal('')]).default(''),
});
export type ReportInput = z.infer<typeof reportSchema>;

/** Things the team can switch off for everyone. */
export const SWITCHES = {
  signups: { name: 'New shops', effect: 'Nobody can open a first shop.' },
  ai: { name: 'AI', effect: 'No new AI work starts. Running work finishes.' },
  publishing: { name: 'Facebook posts', effect: 'Posts wait, and go out when this is on again.' },
  whatsapp: { name: 'WhatsApp messages', effect: 'Messages wait. Order news older than 6 hours is dropped.' },
  replies: { name: 'Automatic replies', effect: 'Comments and Messenger messages wait for a person.' },
  payments: { name: 'Payments', effect: 'Nobody can start a payment. Started ones still count.' },
} as const;
export type SwitchKey = keyof typeof SWITCHES;
export const SWITCH_KEYS = Object.keys(SWITCHES) as [SwitchKey, ...SwitchKey[]];

const reason = z.string().trim().min(3, 'Write a short reason').max(500);
export const adminNoteSchema = z.object({ note: reason });
export const adminExtendSchema = z.object({ days: z.number().int().min(-400).max(400).refine((n) => n !== 0, 'Write a number of days'), note: reason });
export const adminGiftSchema = z.object({ credits: z.number().int().min(1).max(5000), note: reason });
export const adminPlanSchema = z.object({ plan: z.enum(['basic', 'starter', 'growth', 'pro']), note: reason });
export const adminSwitchSchema = z.object({ off: z.boolean(), note: z.string().trim().max(500).default('') });
export type AdminNoteInput = z.infer<typeof adminNoteSchema>;
export type AdminExtendInput = z.infer<typeof adminExtendSchema>;
export type AdminGiftInput = z.infer<typeof adminGiftSchema>;
export type AdminPlanInput = z.infer<typeof adminPlanSchema>;
export type AdminSwitchInput = z.infer<typeof adminSwitchSchema>;

export const adminLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.').max(200),
  /** From Cloudflare Turnstile, when it is on. */
  human: z.string().max(3000).default(''),
});
export const newPasswordSchema = z.string().min(10, 'Use at least 10 characters.').max(200, 'Use 200 characters or fewer.');
export const adminPasswordSchema = z.object({ current: z.string().min(1, 'Enter your current password.').max(200), next: newPasswordSchema });
export type AdminPasswordInput = z.infer<typeof adminPasswordSchema>;
export type AdminLoginInput = z.infer<typeof adminLoginSchema>;
