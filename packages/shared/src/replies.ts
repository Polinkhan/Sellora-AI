import { z } from 'zod';
import { formatTaka } from './money';
import type { Language } from './schemas';

/* Automatic answers on a Facebook Page */

export const facebookSettingsSchema = z.object({
  /** Where a question under a post is answered. */
  comments: z.enum(['off', 'public', 'private', 'both']).default('off'),
  /** Answers Messenger messages with AI. */
  bot: z.boolean().default(false),
});
export type FacebookSettings = z.infer<typeof facebookSettingsSchema>;

/** AI credits for one Messenger answer. */
export const BOT_CREDITS = 1;
/** After this many automatic answers to one person in a day, someone from the shop takes over. */
export const BOT_MAX_PER_DAY = 20;
/** The bot stays quiet this long after a person from the shop wrote. */
export const BOT_PAUSE_HOURS = 12;

export const COMMENT_INTENTS = ['price', 'delivery', 'stock', 'order'] as const;
export type CommentIntent = (typeof COMMENT_INTENTS)[number];

/** Unhappy buyers, and questions a fixed answer would get wrong, are for people. */
const FOR_PEOPLE =
  /fake|fraud|cheat|scam|refund|return|exchange|broken|damage|complain|problem|worst|\bbad\b|baje|kharap|khrp|batpar|protarok|pai ?ni|pai ?nai|not received|didn'?t (get|receive)|ফেক|প্রতার|বাটপার|চিটার|ভুয়া|ভুয়া|বাজে|খারাপ|ফেরত|রিটার্ন|রিফান্ড|এক্সচেঞ্জ|সমস্যা|নষ্ট|ছেঁড়া|ছেড়া|পাইনি|পাই নাই|পাই নি|অভিযোগ/i;
const INTENTS: [CommentIntent, RegExp][] = [
  ['delivery', /deliver|shipping|courier|\bcharge\b|\bcod\b|cash on|ডেলিভারি|ডেলিভারী|কুরিয়ার|কুরিয়ার|চার্জ|ক্যাশ অন/i],
  ['price', /\bprices?\b|\bpric\b|\bprize\b|^\s*pp+\s*[.?!]*\s*$|\brate\b|\bcost\b|how much|\bdam\b|\bdaam\b|\bkoto\b|\bkto\b|দাম|প্রাইস|প্রাইজ|মূল্য|রেট|কত(?!দিন| দিন)/i],
  ['stock', /available|in stock|\bstock\b|\bache\b|\bache ki\b|\bpabo\b|এভেইলেবল|অ্যাভেইলেবল|স্টক|আছে|পাওয়া যাবে|পাওয়া যাবে|পাবো/i],
  ['order', /\border\b|\bbuy\b|want (this|it|one)|\bnibo\b|\bnebo\b|\blagbe\b|\bchai\b|অর্ডার|কিনতে|নিবো|নিব|নেবো|নেব|লাগবে|চাই|কিভাবে|কীভাবে|লিংক|\blink\b/i],
];

/** What a comment asks, or null when a person should read it. Fixed rules: free, instant and predictable. */
export function commentIntent(text: string): CommentIntent | null {
  const words = text.trim();
  if (!words || words.length > 200 || FOR_PEOPLE.test(words)) return null;
  return INTENTS.find(([, pattern]) => pattern.test(words))?.[0] ?? null;
}

/** Whether someone from the shop should read a comment we didn't answer. "Nice!" can wait for ever. */
export const wantsAnswer = (text: string) => FOR_PEOPLE.test(text) || /[?？]|কি না|কিনা|\bki\b|\bkmn\b|\bkemon\b|কেমন|কোথায়|কোথায়|কবে|যোগাযোগ|নাম্বার|নম্বর|\bnumber\b|\binbox\b|ইনবক্স/i.test(text);

type About = { product: string; price: number; /** Set when options have different prices. */ priceTo: number | null; soldOut: boolean; inside: number; outside: number; freeFrom: number | null; link: string };

/** `seed` picks one of a few wordings, so a post doesn't fill up with the same sentence. */
export function commentAnswer(intent: CommentIntent, a: About, language: Language, seed: number, inPrivate = false): string {
  const bn = language === 'bn';
  const taka = (n: number) => formatTaka(n, language);
  const pick = (...options: string[]) => options[Math.abs(seed) % options.length]!;
  const delivery = bn
    ? `ডেলিভারি চার্জ ঢাকায় ${taka(a.inside)}, ঢাকার বাইরে ${taka(a.outside)}${a.freeFrom ? `, ${taka(a.freeFrom)} থেকে ফ্রি` : ''}। পণ্য হাতে পেয়ে টাকা দেবেন।`
    : `Delivery is ${taka(a.inside)} in Dhaka city and ${taka(a.outside)} outside${a.freeFrom ? `, free from ${taka(a.freeFrom)}` : ''}. You pay when it arrives.`;
  if (a.soldOut) return bn ? `${a.product} এই মুহূর্তে স্টকে নেই। আবার এলে এখানে দেখতে পাবেন: ${a.link}` : `${a.product} is sold out right now. You can see here when it's back: ${a.link}`;
  const amount = a.priceTo ? `${taka(a.price)} ${bn ? 'থেকে' : 'to'} ${taka(a.priceTo)}` : taka(a.price);
  const price = bn ? `${a.product}, দাম ${amount}।` : `${a.product} is ${amount}.`;
  const order = bn ? pick(`অর্ডার করুন এখানে: ${a.link}`, `বিস্তারিত ও অর্ডার: ${a.link}`, `এই লিংকে অর্ডার করতে পারবেন: ${a.link}`) : pick(`Order here: ${a.link}`, `Details and order: ${a.link}`, `You can order at this link: ${a.link}`);
  const yes = bn ? 'জি, স্টকে আছে।' : 'Yes, it is in stock.';
  if (inPrivate) {
    return bn
      ? `আপনার কমেন্টের জন্য ধন্যবাদ। ${price} ${delivery}\n\n${order}\n\nএটি স্বয়ংক্রিয় উত্তর। আর কিছু জানতে চাইলে এখানে লিখুন।`
      : `Thank you for your comment. ${price} ${delivery}\n\n${order}\n\nThis is an automatic answer. Write here if you want to know more.`;
  }
  const first = { price, delivery: `${price} ${delivery}`, stock: `${yes} ${price}`, order: price }[intent];
  return `${bn ? pick('ধন্যবাদ।', 'জানতে চাওয়ার জন্য ধন্যবাদ।', '') : pick('Thank you.', 'Thanks for asking.', '')} ${first} ${order}`.trim();
}

/** A buyer who asks for a person gets one, without the AI deciding. */
export const asksForPerson = (text: string) => /^\s*(person|human|agent|admin|call me|মানুষ|এডমিন|অ্যাডমিন|এজেন্ট|কল দিন|কল দেন)\s*[.!।]*\s*$/i.test(text);

export const BOT_WORDS: Record<Language, { intro: string; handover: string }> = {
  bn: { intro: 'এটি স্বয়ংক্রিয় উত্তর। মানুষের সাথে কথা বলতে "মানুষ" লিখুন।', handover: 'দোকানের একজন আপনাকে এখানেই উত্তর দেবেন। একটু অপেক্ষা করুন।' },
  en: { intro: 'This is an automatic answer. Write "person" to talk to someone.', handover: 'Someone from the shop will answer you here. Please wait a little.' },
};

export const answerCommentSchema = z.object({ text: z.string().trim().min(1, 'Write an answer.').max(1000, 'Keep the answer under 1,000 characters.') });
export type AnswerCommentInput = z.infer<typeof answerCommentSchema>;
export const botSwitchSchema = z.object({ on: z.boolean() });

export type PostComment = {
  id: string;
  name: string;
  text: string;
  /** What the post is about. */
  post: string;
  /** answered: by us. waiting: a person should read it. failed: Facebook refused the answer. */
  status: 'answered' | 'waiting' | 'failed' | 'seen';
  url: string;
  createdAt: string;
};
