import { z } from 'zod';
import { themeSchema } from './theme';

/**
 * A page is data: a theme and an ordered list of sections. The storefront has a component
 * for every section, the editor edits this data, and from Phase 2 the AI writes it.
 * It never holds HTML, so a page can't inject scripts into a storefront.
 */
export const PAGE_KINDS = ['home', 'product'] as const;
export type PageKind = (typeof PAGE_KINDS)[number];

export const MAX_SECTIONS = 20;
export const MAX_ITEMS = 12;

// Empty text is allowed: the storefront leaves empty parts out.
const line = z.string().trim().max(120, 'Keep this under 120 characters.').default('');
const text = z.string().trim().max(600, 'Keep this under 600 characters.').default('');
const imageId = z.string().max(40).nullable().default(null);

function section<T extends string, V extends string, P extends z.ZodRawShape>(type: T, variants: readonly [V, ...V[]], props: P) {
  return z.object({
    id: z.string().min(1).max(40),
    type: z.literal(type),
    variant: z.enum(variants as [V, ...V[]]),
    hidden: z.boolean().default(false),
    props: z.object(props),
  });
}

const items = <P extends z.ZodRawShape>(shape: P) =>
  z.array(z.object(shape)).max(MAX_ITEMS, `Add up to ${MAX_ITEMS} items.`).default([]);

export const sectionSchema = z.discriminatedUnion('type', [
  section('hero', ['split', 'cover', 'center'], { heading: line, text, button: line, imageId }),
  section('products', ['grid', 'large'], { heading: line }),
  section('buy', ['split'], {}),
  section('order', ['card'], { heading: line }),
  section('benefits', ['columns', 'list', 'steps'], { heading: line, items: items({ title: line, text }) }),
  section('text', ['plain', 'image'], { heading: line, text: z.string().trim().max(3000).default(''), imageId }),
  section('gallery', ['grid', 'strip'], { heading: line, imageIds: z.array(z.string().max(40)).max(MAX_ITEMS).default([]) }),
  section('video', ['wide'], { heading: line, url: z.string().trim().max(200).default('') }),
  section('reviews', ['cards'], { heading: line, items: items({ name: line, text }) }),
  section('faq', ['list'], { heading: line, items: items({ question: line, answer: text }) }),
  section('promise', ['band', 'card'], { heading: line, text }),
  section('comparison', ['table'], { heading: line, ours: line, others: line, items: items({ title: line, ours: line, others: line }) }),
  section('countdown', ['band'], { heading: line, endsAt: z.string().datetime().nullable().default(null) }),
]);

export type Section = z.infer<typeof sectionSchema>;
export type SectionType = Section['type'];
export type SectionOf<T extends SectionType> = Extract<Section, { type: T }>;

export const pageSpecSchema = z.object({
  version: z.literal(1),
  /** Null on a product page = same look as the home page. */
  theme: themeSchema.nullable(),
  sections: z
    .array(sectionSchema)
    .max(MAX_SECTIONS, `A page can have up to ${MAX_SECTIONS} sections.`)
    .refine((s) => new Set(s.map((x) => x.id)).size === s.length, 'Two sections have the same id.'),
  /** What Google, Facebook and WhatsApp show for a link to the page. Empty = made from the shop or product. */
  seo: z.object({ title: z.string().trim().max(70).default(''), description: z.string().trim().max(200).default(''), imageId }).optional(),
});
export type PageSpec = z.infer<typeof pageSpecSchema>;

/** Which sections each kind of page can use, in the order the editor offers them. */
export const SECTIONS_FOR: Record<PageKind, readonly SectionType[]> = {
  home: ['hero', 'products', 'benefits', 'text', 'gallery', 'reviews', 'comparison', 'faq', 'promise', 'countdown', 'video'],
  product: ['hero', 'buy', 'order', 'benefits', 'text', 'gallery', 'reviews', 'comparison', 'faq', 'promise', 'countdown', 'video'],
};

/** Why a page can't go live yet, or null. Drafts may be unfinished; published pages must be able to sell. */
export function publishProblem(kind: PageKind, spec: PageSpec): string | null {
  if (spec.sections.some((s) => !SECTIONS_FOR[kind].includes(s.type))) return 'This page has a section that belongs on another page.';
  const visible = spec.sections.filter((s) => !s.hidden);
  if (kind === 'home') {
    return visible.some((s) => s.type === 'products') ? null : 'Add or show a Products section, so buyers can find what you sell.';
  }
  const forms = visible.filter((s) => s.type === 'buy' || s.type === 'order').length;
  if (forms === 0) return 'Add or show an order section, so buyers can order.';
  if (forms > 1) return 'Keep only one order section on the page.';
  return null;
}

/** Every uploaded image a page uses. */
export function pageImageIds(spec: PageSpec): string[] {
  const ids = spec.sections.flatMap((s) => {
    if (s.type === 'gallery') return s.props.imageIds;
    if (s.type === 'hero' || s.type === 'text') return s.props.imageId ? [s.props.imageId] : [];
    return [];
  });
  if (spec.seo?.imageId) ids.push(spec.seo.imageId);
  return [...new Set(ids)];
}

/** The video id from any common YouTube link, or null. Only the id ever reaches the page. */
export function youtubeId(url: string): string | null {
  const m = /^(?:https?:\/\/)?(?:www\.|m\.)?(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/))([\w-]{11})(?![\w-])/.exec(url.trim());
  return m?.[1] ?? null;
}

/** Sections with nothing to show are left out of the storefront. The editor says so. */
export function isSectionEmpty(s: Section, productPhotos: number): boolean {
  switch (s.type) {
    case 'text':
      return !s.props.text;
    case 'benefits':
    case 'reviews':
      return !s.props.items.some((i) => i.text || ('title' in i && i.title));
    case 'faq':
      return !s.props.items.some((i) => i.question && i.answer);
    case 'comparison':
      return !s.props.items.some((i) => i.title && (i.ours || i.others));
    case 'promise':
      return !s.props.heading && !s.props.text;
    case 'gallery':
      // Without chosen photos, a product page shows the product's other photos.
      return !s.props.imageIds.length && productPhotos < 2;
    case 'video':
      return !youtubeId(s.props.url);
    case 'countdown':
      return !s.props.endsAt;
    default:
      return false;
  }
}
