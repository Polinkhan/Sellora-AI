import { z } from 'zod';
import { INSIDE_DHAKA, isDistrict } from './districts';
import { LANGUAGES, phoneSchema } from './schemas';

/** ৳5,00,000. Keeps every order total well inside a 32-bit integer of paisa. */
export const MAX_PRICE = 50_000_000;
export const MAX_ORDER_TOTAL = 2_000_000_000;
export const MAX_QUANTITY = 20;
export const MAX_IMAGES = 8;
export const MAX_VARIANTS = 50;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const PRODUCT_STATUSES = ['draft', 'active', 'archived'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const ORDER_STATUSES = [
  'new',
  'confirmed',
  'packed',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** The steps a seller can take from each status. */
export const ORDER_MOVES: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: ['returned'],
  returned: [],
  cancelled: [],
};

export function canMoveOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_MOVES[from].includes(to);
}

// Products

export const MAX_CATEGORIES = 30;
export const categoryNameSchema = z.string().trim().min(2, 'Category name is too short.').max(40, 'Category name is too long.');
/** The whole list, in the order the shop shows it. Categories left out are removed; their products stay. */
export const categoriesSchema = z.object({
  categories: z
    .array(z.object({ id: z.string().optional(), name: categoryNameSchema }))
    .max(MAX_CATEGORIES, `Add up to ${MAX_CATEGORIES} categories.`)
    .refine((c) => new Set(c.map((x) => x.name.toLowerCase())).size === c.length, 'Two categories have the same name.'),
});
export type CategoriesInput = z.infer<typeof categoriesSchema>;

const price = z
  .number()
  .int()
  .min(100, 'Enter a price of at least ৳1.')
  .max(MAX_PRICE, 'The highest price is ৳5,00,000.');
const stock = z
  .number()
  .int()
  .min(0, "Stock can't be below 0.")
  .max(1_000_000, 'Stock is too large.')
  .nullable();

const variantSchema = z.object({
  /** Set for a variant that already exists; left out for a new one. */
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(1, 'Name each option, like "Red, L".')
    .max(60, 'Option name is too long.'),
  price: price.nullable().default(null),
  /** Left out = keep the current stock, so an edit can't undo sales made meanwhile. */
  stock: stock.optional(),
});

const productFields = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Product name is too short.')
    .max(120, 'Product name is too long.'),
  description: z.string().trim().max(5000, 'Description is too long.'),
  price,
  comparePrice: price.nullable(),
  /** What the seller pays for one. Buyers never see it. */
  cost: z.number().int().min(0).max(MAX_PRICE, 'The highest price is ৳5,00,000.').nullable(),
  stock,
  status: z.enum(PRODUCT_STATUSES),
  categoryId: z.string().max(40).nullable(),
  imageIds: z.array(z.string()).max(MAX_IMAGES, `Add up to ${MAX_IMAGES} photos.`),
  variants: z
    .array(variantSchema)
    .max(MAX_VARIANTS, `Add up to ${MAX_VARIANTS} options.`)
    .refine(
      (v) => new Set(v.map((x) => x.name.toLowerCase())).size === v.length,
      'Two options have the same name.',
    ),
});

export const createProductSchema = productFields.extend({
  description: productFields.shape.description.default(''),
  comparePrice: productFields.shape.comparePrice.default(null),
  cost: productFields.shape.cost.default(null),
  stock: productFields.shape.stock.default(null),
  status: productFields.shape.status.default('draft'),
  categoryId: productFields.shape.categoryId.default(null),
  imageIds: productFields.shape.imageIds.default([]),
  variants: productFields.shape.variants.default([]),
});
/** Every field is optional; only the ones sent change. */
export const updateProductSchema = productFields.partial();

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;

// Delivery and shop settings

export type DeliveryRules = {
  deliveryInside: number;
  deliveryOutside: number;
  freeDeliveryMin: number | null;
};

export function deliveryCharge(rules: DeliveryRules, district: string, subtotal: number): number {
  if (rules.freeDeliveryMin != null && subtotal >= rules.freeDeliveryMin) return 0;
  return district === INSIDE_DHAKA ? rules.deliveryInside : rules.deliveryOutside;
}

export const chargeSchema = z.number().int().min(0).max(100_000, 'The highest delivery charge is ৳1,000.');

export const shopSettingsSchema = z
  .object({
    name: z.string().trim().min(2, 'Shop name is too short.').max(60, 'Shop name is too long.'),
    language: z.enum(LANGUAGES),
    contactPhone: phoneSchema.nullable(),
    deliveryInside: chargeSchema,
    deliveryOutside: chargeSchema,
    freeDeliveryMin: z.number().int().min(100).max(MAX_PRICE).nullable(),
    // Shown at the bottom of every page.
    about: z.string().trim().max(300, 'Keep this under 300 characters.'),
    address: z.string().trim().max(200, 'Address is too long.'),
    facebookUrl: z.union([z.literal(''), z.string().trim().max(200).regex(/^https:\/\/(www\.|m\.|web\.)?(facebook|fb)\.com\/[^\s"<>]+$/, 'Paste the full link to your Facebook page.')]),
    returnPolicy: z.string().trim().max(3000, 'Keep this under 3,000 characters.'),
    /** Meta gives a pixel a 15 or 16-digit number. */
    pixelId: z.union([z.literal(''), z.string().trim().regex(/^\d{10,20}$/, 'A Pixel ID is a long number without letters.')]),
    /** Puts a WhatsApp button on the storefront. Works with any WhatsApp number. */
    whatsappNumber: z.union([z.literal(''), phoneSchema]),
    /** Sent by the seller to risky buyers. The platform never touches this money. */
    advanceText: z.string().trim().max(400, 'Keep this under 400 characters.'),
  })
  .partial();
export type ShopSettingsInput = z.infer<typeof shopSettingsSchema>;

// Orders

/** Who gets the parcel and where. */
export const orderBuyerFields = {
  name: z.string().trim().min(2, 'Enter your full name.').max(80, 'Name is too long.'),
  phone: phoneSchema,
  address: z
    .string()
    .trim()
    .min(5, 'Enter the house, road or village.')
    .max(300, 'Address is too long.'),
  area: z.string().trim().min(2, 'Enter the area or thana.').max(80, 'Area is too long.'),
  district: z.string().refine(isDistrict, 'Choose a district.'),
  note: z.string().trim().max(500, 'Note is too long.').default(''),
};

const orderFields = z.object({
  ...orderBuyerFields,
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1).nullable().default(null),
        quantity: z
          .number()
          .int()
          .min(1)
          .max(MAX_QUANTITY, `Order up to ${MAX_QUANTITY} of one item.`),
      }),
    )
    .min(1, 'Add at least one product.')
    .max(20, 'Order up to 20 different items.'),
  /** Random per form. Sending the same key again returns the first order. */
  idempotencyKey: z.string().min(16).max(64),
});

/** Whatever the buyer typed. A code that doesn't work is refused with a reason. */
const promoCode = z.string().max(40).default('');
export const discountSchema = z.number().int().min(0).max(MAX_PRICE, 'This discount is too large.');

export const placeOrderSchema = orderFields.extend({ promo: promoCode });
/** Orders the seller types in from a call or Messenger. The charge can be agreed by hand. */
export const manualOrderSchema = orderFields.extend({ deliveryCharge: chargeSchema.optional(), discount: discountSchema.optional() });

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;
export type ManualOrderInput = z.infer<typeof manualOrderSchema>;

export const moveOrderSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(300).default(''),
});
export type MoveOrderInput = z.infer<typeof moveOrderSchema>;

/** Products on one page of a shop. */
export const SHOP_PAGE = 48;

/** What buyers can ask of a shop's products: a category, some words, or the ones in their cart. */
export const browseSchema = z.object({
  category: z.string().max(80).default(''),
  q: z.string().trim().max(60).default(''),
  ids: z
    .string()
    .max(2000)
    .optional()
    .transform((v) => v?.split(',').filter(Boolean).slice(0, SHOP_PAGE)),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type BrowseInput = z.infer<typeof browseSchema>;

export const listOrdersSchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  search: z.string().trim().max(80).default(''),
  /** Only new orders with a medium or high risk. */
  check: z.enum(['1']).optional(),
  /** Only orders the courier didn't accept. */
  failed: z.enum(['1']).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
});
export type ListOrdersInput = z.infer<typeof listOrdersSchema>;
