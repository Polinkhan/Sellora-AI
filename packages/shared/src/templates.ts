import type { PageKind, PageSpec, Section } from './pages';
import type { Language } from './schemas';
import { DEFAULT_THEME, type Theme } from './theme';

/**
 * Ready-made pages. The wording only says what is true for every shop on the platform
 * (cash on delivery, delivery to all districts). Return policies, delivery times and
 * reviews are for the seller to add.
 */
const COPY = {
  en: {
    shopNow: 'See products',
    orderNow: 'Order now',
    products: 'Our products',
    newIn: 'New in the shop',
    homeText: 'Choose what you like and pay when it reaches you.',
    why: 'Shopping with us',
    cod: ['Cash on delivery', 'Pay when the parcel is in your hands.'],
    everywhere: ['Delivery across Bangladesh', 'We send to all 64 districts.'],
    call: ['Easy to order', 'No account and no advance payment needed.'],
    howTitle: 'How to order',
    how: [
      ['Fill in the form', 'Your name, mobile number and address.'],
      ['We confirm', 'We call you to confirm the order.'],
      ['Pay on delivery', 'Pay in cash when the parcel arrives.'],
    ],
    about: 'About us',
    closer: 'A closer look',
    faq: 'Questions',
    faqs: [
      ['How do I pay?', 'In cash, when the parcel arrives.'],
      ['How much is delivery?', 'The order form shows the charge as soon as you choose your district.'],
      ['Do I need an account?', 'No. Your name, mobile number and address are enough.'],
    ],
  },
  bn: {
    shopNow: 'পণ্য দেখুন',
    orderNow: 'অর্ডার করুন',
    products: 'আমাদের পণ্য',
    newIn: 'শপে নতুন',
    homeText: 'পছন্দের পণ্য বেছে নিন, হাতে পেয়ে টাকা দিন।',
    why: 'আমাদের সাথে কেনাকাটা',
    cod: ['ক্যাশ অন ডেলিভারি', 'পণ্য হাতে পেয়ে টাকা দিন।'],
    everywhere: ['সারা বাংলাদেশে ডেলিভারি', 'আমরা ৬৪ জেলাতেই পাঠাই।'],
    call: ['সহজে অর্ডার', 'অ্যাকাউন্ট বা অগ্রিম টাকা লাগে না।'],
    howTitle: 'যেভাবে অর্ডার করবেন',
    how: [
      ['ফর্ম পূরণ করুন', 'আপনার নাম, মোবাইল নম্বর ও ঠিকানা দিন।'],
      ['আমরা নিশ্চিত করব', 'কল করে অর্ডার নিশ্চিত করা হবে।'],
      ['পণ্য পেয়ে টাকা দিন', 'পার্সেল হাতে পেয়ে নগদ টাকা দিন।'],
    ],
    about: 'আমাদের কথা',
    closer: 'কাছ থেকে দেখুন',
    faq: 'সাধারণ প্রশ্ন',
    faqs: [
      ['কীভাবে টাকা দেব?', 'পার্সেল হাতে পেয়ে নগদ টাকা দিন।'],
      ['ডেলিভারি চার্জ কত?', 'জেলা বেছে নিলেই অর্ডার ফর্মে চার্জ দেখা যাবে।'],
      ['অ্যাকাউন্ট লাগবে?', 'না। নাম, মোবাইল নম্বর আর ঠিকানাই যথেষ্ট।'],
    ],
  },
} as const;

type Copy = (typeof COPY)[Language];
type Draft = Section extends infer S ? (S extends Section ? Omit<S, 'id' | 'hidden'> : never) : never;

const pair = ([title, text]: readonly [string, string]) => ({ title, text });
const three = (c: Copy) => [pair(c.cod), pair(c.everywhere), pair(c.call)];
const faq = (c: Copy): Draft => ({
  type: 'faq',
  variant: 'list',
  props: { heading: c.faq, items: c.faqs.map(([question, answer]) => ({ question, answer })) },
});
const steps = (c: Copy): Draft => ({ type: 'benefits', variant: 'steps', props: { heading: c.howTitle, items: c.how.map(pair) } });
const buy: Draft = { type: 'buy', variant: 'split', props: {} };

type Template = {
  name: string;
  description: string;
  theme: Theme;
  home: (c: Copy) => Draft[];
  product: (c: Copy) => Draft[];
};

export const TEMPLATES = {
  simple: {
    name: 'Simple',
    description: 'Straight to the products. This is what every new shop starts with.',
    theme: DEFAULT_THEME,
    home: (c) => [{ type: 'products', variant: 'grid', props: { heading: c.products } }],
    product: () => [buy],
  },
  launch: {
    name: 'Launch',
    description: 'Explains the offer and answers questions. Good for a shop built around one product.',
    theme: { palette: 'navy', font: 'modern', corners: 'soft' },
    home: (c) => [
      { type: 'hero', variant: 'split', props: { heading: '', text: c.homeText, button: c.shopNow, imageId: null } },
      { type: 'products', variant: 'grid', props: { heading: c.products } },
      steps(c),
      faq(c),
    ],
    product: (c) => [
      { type: 'hero', variant: 'split', props: { heading: '', text: '', button: c.orderNow, imageId: null } },
      { type: 'benefits', variant: 'columns', props: { heading: c.why, items: three(c) } },
      { type: 'gallery', variant: 'grid', props: { heading: c.closer, imageIds: [] } },
      faq(c),
      { type: 'order', variant: 'card', props: { heading: '' } },
    ],
  },
  boutique: {
    name: 'Boutique',
    description: 'Big photos and quiet type, for clothing, jewellery and home decor.',
    theme: { palette: 'plum', font: 'elegant', corners: 'square' },
    home: (c) => [
      { type: 'hero', variant: 'cover', props: { heading: '', text: c.homeText, button: c.shopNow, imageId: null } },
      { type: 'products', variant: 'large', props: { heading: c.newIn } },
      { type: 'text', variant: 'image', props: { heading: c.about, text: '', imageId: null } },
      { type: 'benefits', variant: 'list', props: { heading: '', items: three(c) } },
    ],
    product: (c) => [
      buy,
      { type: 'gallery', variant: 'strip', props: { heading: c.closer, imageIds: [] } },
      { type: 'benefits', variant: 'list', props: { heading: '', items: three(c) } },
    ],
  },
  everyday: {
    name: 'Everyday',
    description: 'Warm and rounded, for food, beauty and daily needs.',
    theme: { palette: 'brick', font: 'friendly', corners: 'round' },
    home: (c) => [
      { type: 'hero', variant: 'center', props: { heading: '', text: c.homeText, button: c.shopNow, imageId: null } },
      { type: 'products', variant: 'grid', props: { heading: c.products } },
      { type: 'benefits', variant: 'columns', props: { heading: '', items: three(c) } },
    ],
    product: (c) => [buy, steps(c), faq(c)],
  },
} satisfies Record<string, Template>;

export type TemplateId = keyof typeof TEMPLATES;

/** A page made from a template. Product pages keep the shop's own look, so their theme is null. */
export function pageFromTemplate(id: TemplateId, kind: PageKind, language: Language): PageSpec {
  const template: Template = TEMPLATES[id];
  const drafts = template[kind](COPY[language]);
  return {
    version: 1,
    theme: kind === 'home' ? template.theme : null,
    sections: drafts.map((d, i) => ({ ...d, id: `${id}-${i + 1}`, hidden: false }) as Section),
  };
}

/** What buyers see until the seller publishes a page of their own. */
export const standardPage = (kind: PageKind, language: Language) => pageFromTemplate('simple', kind, language);
