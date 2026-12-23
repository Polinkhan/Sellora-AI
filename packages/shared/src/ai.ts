import { z } from 'zod';
import { PLAN_WEEKS, POSTS_A_WEEK, addDays, dhakaDay, planDays } from './calendar';
import { sectionSchema } from './pages';
import { languageSchema, type Language } from './schemas';

/** What each AI action costs. See docs/MASTERPLAN.md, What a credit buys. */
export const CREDIT_COSTS = {
  page: 20,
  section: 2,
  posts: 15,
  /** For each planned post. */
  calendar: 5,
  rewrite: 1,
  cutout: 1,
  scene: 3,
} as const;
export type AiJobType = keyof typeof CREDIT_COSTS;

/** Backgrounds for a product photo. */
export const SCENES = {
  studio: { en: 'Studio', bn: 'স্টুডিও', prompt: 'clean seamless studio backdrop in a soft neutral colour, gentle natural shadow' },
  home: { en: 'At home', bn: 'ঘরে', prompt: 'on a tidy wooden table in a bright modern Bangladeshi home, soft daylight from a window' },
  outdoor: { en: 'Outdoors', bn: 'বাইরে', prompt: 'outdoors on a stone surface with blurred green plants behind, soft morning light' },
  festive: { en: 'Festive', bn: 'উৎসব', prompt: 'warm festive setting with softly glowing lights and marigold flowers out of focus' },
} as const;
export type SceneId = keyof typeof SCENES;

const notes = z.string().trim().max(500, 'Keep this under 500 characters.').default('');
const id = z.string().min(1).max(40);
const request = {
  /** The same request sent twice starts one job. */
  requestId: z.string().uuid(),
};

/** Sections the AI can rewrite. The others hold no words, or words only a buyer can give (reviews). */
export const AI_SECTIONS = ['hero', 'benefits', 'text', 'faq', 'comparison', 'promise'] as const;
export type AiSectionType = (typeof AI_SECTIONS)[number];
export const canRewriteSection = (type: string): type is AiSectionType => (AI_SECTIONS as readonly string[]).includes(type);

export const startAiJobSchema = z.discriminatedUnion('type', [
  z.object({ ...request, type: z.literal('page'), /** "home" or a product id. */ key: id, language: languageSchema, notes }),
  z.object({
    ...request,
    type: z.literal('section'),
    key: id,
    section: sectionSchema.refine((s) => canRewriteSection(s.type), "AI can't write this section."),
    language: languageSchema,
    notes,
  }),
  z.object({ ...request, type: z.literal('posts'), productId: id, languages: z.array(languageSchema).min(1).max(2), notes }),
  z.object({
    ...request,
    type: z.literal('calendar'),
    weeks: z.number().refine((n) => (PLAN_WEEKS as readonly number[]).includes(n), 'Choose 1, 2 or 4 weeks.'),
    perWeek: z.number().refine((n) => (POSTS_A_WEEK as readonly number[]).includes(n), 'Choose 3, 5 or 7 posts a week.'),
    /** Empty = the AI chooses from everything on sale. */
    productIds: z.array(id).max(20, 'Choose up to 20 products.').default([]),
    language: languageSchema,
    notes,
  }),
  z.object({
    ...request,
    type: z.literal('rewrite'),
    what: z.enum(['description', 'caption']),
    name: z.string().trim().max(120).default(''),
    text: z.string().trim().max(5000).default(''),
    imageIds: z.array(id).max(10).default([]),
    productId: id.nullable().default(null),
    language: languageSchema,
    notes,
  }),
  z.object({ ...request, type: z.literal('cutout'), imageId: id }),
  z.object({ ...request, type: z.literal('scene'), imageId: id, scene: z.enum(['studio', 'home', 'outdoor', 'festive']), notes }),
]);
export type StartAiJobInput = z.infer<typeof startAiJobSchema>;

/** Plans begin tomorrow, so there is time to read them first. */
export const calendarStart = (now: Date | number) => addDays(dhakaDay(now), 1);
export function creditCost(input: { type: Exclude<AiJobType, 'calendar'> } | { type: 'calendar'; weeks: number; perWeek: number }, now: Date | number = Date.now()): number {
  return input.type === 'calendar' ? CREDIT_COSTS.calendar * planDays(calendarStart(now), input.weeks, input.perWeek).length : CREDIT_COSTS[input.type];
}

/** What the seller sees while waiting. */
export const AI_STEPS = {
  waiting: 'Waiting to start',
  reading: 'Looking at your product',
  writing: 'Writing the text',
  drawing: 'Making the pictures',
  checking: 'Checking the text',
} as const;
export type AiStep = keyof typeof AI_STEPS;

/* Posts */

export const TONES = { simple: 'Simple', friendly: 'Friendly', offer: 'Offer' } as const;
export type Tone = keyof typeof TONES;

export type Caption = { tone: Tone; language: Language; text: string };

/** How a post image is laid out. Our own code draws the words, because image models misspell Bangla. */
export const POST_DESIGNS = { photo: 'Photo with headline', offer: 'Price', points: 'Key points' } as const;
export type PostDesign = keyof typeof POST_DESIGNS;
export const MAX_POST_IMAGES = 6;

export const postImageSchema = z.object({
  design: z.enum(['photo', 'offer', 'points']),
  headline: z.string().trim().min(1, 'Write a headline.').max(80, 'Keep the headline under 80 characters.'),
  points: z.array(z.string().trim().max(60, 'Keep each point under 60 characters.')).max(4).default([]),
  /** The product photo to use. Null = the main one. */
  photoId: id.nullable().default(null),
});
export type PostImageInput = z.infer<typeof postImageSchema>;

const caption = z.string().trim().max(3000, 'Keep the caption under 3,000 characters.');
export const createPostSchema = z.object({ productId: id });
export type CreatePostInput = z.infer<typeof createPostSchema>;
export const updatePostSchema = z.object({ caption, imageIds: z.array(id).max(MAX_POST_IMAGES, `A post can have up to ${MAX_POST_IMAGES} photos.`), plannedAt: z.string().datetime({ offset: true }).nullable() }).partial();
export type UpdatePostInput = z.infer<typeof updatePostSchema>;

/* Policy: words Meta rejects or that a seller can't back up. A plain list, so it also works without AI. */

const POLICY: { pattern: RegExp; why: string }[] = [
  { pattern: /\b(100|hundred)\s*(%|percent)\s*(guarantee|guaranteed|cure|safe|result)/i, why: 'Facebook rejects "100% guaranteed" claims.' },
  { pattern: /(১০০|100)\s*(%|ভাগ|পার্সেন্ট|শতভাগ)?\s*(গ্যারান্টি|গ্যারান্টেড|নিশ্চিত ফল)|শতভাগ\s*(গ্যারান্টি|নিশ্চিত)/, why: 'Facebook rejects "100% guaranteed" claims.' },
  { pattern: /\b(guaranteed results?|miracle|instant (weight loss|whitening|results?)|lose \d+ ?kg)\b/i, why: 'Facebook rejects promises of guaranteed or instant results.' },
  { pattern: /(\d+|[০-৯]+)\s*দিনে(ই)?\s*(ফর্সা|চিকন|মোটা|লম্বা)|ম্যাজিক(ের)? মতো|স্থায়ী(ভাবে)? ফর্সা/, why: 'Facebook rejects promises of guaranteed or instant results.' },
  { pattern: /\b(cures?|treats?|heals?)\s+(\w+\s+)?(cancer|diabetes|acne|pain|disease|asthma|arthritis|hair ?loss)/i, why: 'Only registered medicine may claim to treat an illness.' },
  { pattern: /(ক্যান্সার|ডায়াবেটিস|অ্যাজমা|বাত|ব্যথা|রোগ|চুল পড়া)\s*(সম্পূর্ণ\s*)?(ভালো করে|সারায়|নিরাময়|দূর করে|মুক্তি)/, why: 'Only registered medicine may claim to treat an illness.' },
  { pattern: /\b(gun|pistol|ammunition|cigarettes?|vape|e-?cigarette|tobacco|whisky|vodka|beer|viagra|sex toys?|cannabis)\b/i, why: 'Facebook does not allow selling this kind of product.' },
  { pattern: /(পিস্তল|বন্দুক|সিগারেট|ভেপ|তামাক|গাঁজা|মদ(?=\s|$)|যৌন শক্তি|যৌন উত্তেজক)/, why: 'Facebook does not allow selling this kind of product.' },
];

export type PolicyProblem = { quote: string; why: string };

export function policyProblems(text: string): PolicyProblem[] {
  const found = POLICY.flatMap(({ pattern, why }) => {
    const m = pattern.exec(text);
    return m ? [{ quote: m[0].trim(), why }] : [];
  });
  return found.filter((p, i) => found.findIndex((x) => x.why === p.why) === i);
}

const digits = (s: string) => Number(s.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/,/g, ''));

/** Taka amounts in a text that are none of the allowed ones (paisa). */
export function wrongPrices(text: string, allowed: number[]): string[] {
  const money = /(?:৳|\bTk\.?|\bBDT)\s?([\d০-৯][\d০-৯,]*)|([\d০-৯][\d০-৯,]*)\s?(?:টাকা|taka\b|tk\b|৳|\/-)/gi;
  return [...text.matchAll(money)].filter((m) => !allowed.includes(digits(m[1] ?? m[2]!) * 100)).map((m) => m[0].trim());
}
