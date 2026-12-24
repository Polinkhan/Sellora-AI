import { TEMPLATES, pageFromTemplate, type Language, type PageSpec, type Section, type TemplateId } from '@sellora/shared';
import sample from '@/app/site/sample.webp';
import type { PageData } from '@/components/sections';

export const LOOKS = ['boutique', 'launch', 'simple', 'everyday'] as const satisfies readonly TemplateId[];
export type Look = (typeof LOOKS)[number];
export const isLook = (v: string): v is Look => (LOOKS as readonly string[]).includes(v);

/** What an AI-written page adds to a template. Only facts from the seller's own lines and the photo. */
const WORDS = {
  en: {
    shop: 'Rupkotha', name: 'Maroon Jamdani Saree', headline: 'A maroon jamdani for the days that matter',
    text: 'Cotton jamdani with small white motifs across the body and a gold border. The blouse piece comes with it.',
    why: 'About this saree',
    points: [['Cotton jamdani', 'Motifs across the whole body.'], ['Gold border', 'The same pattern on the folded end.'], ['Blouse piece included', 'Nothing more to buy.']],
  },
  bn: {
    shop: 'রূপকথা', name: 'মেরুন জামদানি শাড়ি', headline: 'বিশেষ দিনের মেরুন জামদানি',
    text: 'কটন জামদানি, পুরো জমিনে ছোট সাদা নকশা আর সোনালি পাড়। সাথে ব্লাউজ পিস আছে।',
    why: 'শাড়িটি সম্পর্কে',
    points: [['কটন জামদানি', 'পুরো জমিনজুড়ে নকশা।'], ['সোনালি পাড়', 'ভাঁজ করা অংশেও একই নকশা।'], ['ব্লাউজ পিস আছে', 'আলাদা কিনতে হবে না।']],
  },
} as const;

export function examplePage(look: Look, language: Language): { spec: PageSpec; data: PageData } {
  const w = WORDS[language];
  const about: Section = {
    id: 'about', type: 'benefits', hidden: false, variant: look === 'boutique' ? 'list' : 'columns',
    props: { heading: w.why, items: w.points.map(([title, text]) => ({ title, text })) },
  };
  const page = pageFromTemplate(look, 'product', language);
  const [first, ...rest] = page.sections.map((s): Section => (s.type === 'hero' ? { ...s, props: { ...s.props, heading: w.headline, text: w.text } } : s));
  const image = { id: 'sample', url: sample.src, thumbUrl: sample.src, width: sample.width, height: sample.height };
  const product = {
    id: 'sample', slug: 'sample', name: w.name, description: first!.type === 'hero' ? '' : w.text, price: 245_000, comparePrice: null,
    category: null, images: [image], variants: [], maxQuantity: 5,
  };
  return {
    spec: { ...page, theme: TEMPLATES[look].theme, sections: [first!, about, ...rest] },
    data: {
      shop: {
        name: w.shop, subdomain: 'rupkotha', url: '', category: 'fashion', language, contactPhone: null,
        delivery: { deliveryInside: 7000, deliveryOutside: 13_000, freeDeliveryMin: null },
        theme: TEMPLATES[look].theme, hasCart: false, categories: [], savesIncomplete: false, messagesBuyers: false, asksOffers: false, checksBuyers: false,
        about: '', address: '', facebookUrl: '', returnPolicy: '', pixelId: '', whatsappNumber: '',
      },
      products: [product], total: 1, product, images: {},
    },
  };
}
