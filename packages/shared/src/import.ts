import { z } from 'zod';
import { MAX_VARIANTS, categoryNameSchema, createProductSchema } from './commerce';
import { takaToPaisa } from './money';
import { toAsciiDigits } from './phone';
import { parseSheet } from './sheet';

export const MAX_IMPORT = 300;

export const importRowSchema = createProductSchema
  .pick({ name: true, description: true, price: true, comparePrice: true, cost: true, stock: true, variants: true })
  .extend({ category: categoryNameSchema.nullable().default(null) })
  .refine((p) => p.comparePrice === null || p.comparePrice > p.price, {
    path: ['comparePrice'],
    message: 'The old price must be higher than the selling price.',
  });
export const importProductsSchema = z.object({
  /** Imported products have no photos yet, so the seller may want to add those first. */
  show: z.boolean().default(false),
  products: z.array(importRowSchema).min(1, 'Add at least one product.').max(MAX_IMPORT, `Import up to ${MAX_IMPORT} products at a time.`),
});
export type ImportProduct = z.infer<typeof importRowSchema>;
export type ImportProductsInput = z.infer<typeof importProductsSchema>;

const COLUMNS = {
  name: ['name', 'product', 'product name', 'title', 'পণ্য', 'পণ্যের নাম', 'নাম'],
  price: ['price', 'selling price', 'দাম', 'মূল্য'],
  comparePrice: ['old price', 'compare price', 'regular price', 'আগের দাম'],
  cost: ['cost', 'cost price', 'buying price', 'কেনা দাম', 'ক্রয়মূল্য'],
  stock: ['stock', 'quantity', 'qty', 'স্টক', 'পরিমাণ'],
  category: ['category', 'ক্যাটাগরি'],
  option: ['option', 'variant', 'size', 'colour', 'color', 'অপশন', 'সাইজ', 'রং'],
  description: ['description', 'details', 'বিবরণ'],
} as const;
type Column = keyof typeof COLUMNS;

/** The columns to show sellers, in order. */
export const IMPORT_COLUMNS = ['Name', 'Price', 'Old price', 'Cost', 'Stock', 'Category', 'Option', 'Description'] as const;

export type SheetResult = { products: ImportProduct[]; problems: { row: number; message: string }[] };

/**
 * Turns a sheet into products. Rows with the same name and an option become one product with
 * several options. Row numbers count the heading row, as the seller's own sheet does.
 */
export function readProductSheet(input: string): SheetResult {
  const [head, ...rows] = parseSheet(input);
  const names = (head ?? []).map((h) => h.toLowerCase());
  const at = Object.fromEntries(
    Object.entries(COLUMNS).map(([column, words]) => [column, names.findIndex((n) => (words as readonly string[]).includes(n))]),
  ) as Record<Column, number>;
  if (at.name < 0 || at.price < 0) {
    return { products: [], problems: [{ row: 1, message: 'The first row needs the headings "Name" and "Price".' }] };
  }

  const problems: SheetResult['problems'] = [];
  const drafts = new Map<string, { row: number; product: Record<string, unknown> & { price: number; variants: Record<string, unknown>[] } }>();
  rows.forEach((cells, i) => {
    const row = i + 2;
    const cell = (c: Column) => (at[c] < 0 ? '' : (cells[at[c]] ?? ''));
    const problem = (message: string) => problems.push({ row, message });
    const amount = (c: Column) => takaToPaisa(cell(c).replace(/^(৳|tk\.?|bdt)\s*/i, ''));
    const name = cell('name');
    const price = amount('price');
    const compare = cell('comparePrice') ? amount('comparePrice') : null;
    const cost = cell('cost') ? amount('cost') : null;
    const stockText = toAsciiDigits(cell('stock'));
    if (!name) return problem('The name is missing.');
    if (!price) return problem(`Check the price of ${name}.`);
    if (cell('comparePrice') && !compare) return problem(`Check the old price of ${name}.`);
    if (cell('cost') && cost === null) return problem(`Check the cost of ${name}.`);
    if (!/^\d*$/.test(stockText)) return problem(`Check the stock of ${name}. Use a whole number, or leave it empty.`);
    const stock = stockText ? Number(stockText) : null;
    const option = cell('option');
    const known = drafts.get(name.toLowerCase());
    if (known) {
      if (!option || !known.product.variants.length) return problem(`${name} is in the sheet twice. Give each row a different option.`);
      if (known.product.variants.length >= MAX_VARIANTS) return problem(`${name} has more than ${MAX_VARIANTS} options.`);
      known.product.variants.push({ name: option, price: price === known.product.price ? null : price, stock });
      return;
    }
    drafts.set(name.toLowerCase(), {
      row,
      product: {
        name,
        description: cell('description'),
        price,
        comparePrice: compare,
        cost,
        stock: option ? null : stock,
        category: cell('category') || null,
        variants: option ? [{ name: option, price: null, stock }] : [],
      },
    });
  });

  const products: ImportProduct[] = [];
  for (const { row, product } of drafts.values()) {
    const parsed = importRowSchema.safeParse(product);
    if (parsed.success) products.push(parsed.data);
    else problems.push({ row, message: `${String(product.name)}: ${parsed.error.issues[0]!.message}` });
  }
  if (products.length > MAX_IMPORT) {
    problems.push({ row: 1, message: `Import up to ${MAX_IMPORT} products at a time.` });
    products.length = MAX_IMPORT;
  }
  return { products, problems: problems.sort((a, b) => a.row - b.row) };
}
