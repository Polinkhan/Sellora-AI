import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Media, Prisma, Product, ProductVariant, User } from '@sellora/db';
import {
  MAX_QUANTITY,
  SHOP_PAGE,
  suggestSubdomain,
  type BrowseInput,
  type CreateProductInput,
  type ImportProductsInput,
  type ProductStatus,
  type UpdateProductInput,
} from '@sellora/shared';
import { randomBytes } from 'node:crypto';
import { OPEN } from '../common/open';
import { lockShop } from '../common/lock';
import { imageView } from '../media/media.service';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { ReviewsService } from '../reviews/reviews.service';
import { ensureCategories } from './categories.service';

const include = {
  category: { select: { name: true, slug: true } },
  variants: { orderBy: { position: 'asc' } },
  images: { orderBy: { position: 'asc' } },
} satisfies Prisma.ProductInclude;

const forBuyers = { ...include, shop: { select: { maxPerOrder: true } } } satisfies Prisma.ProductInclude;

type FullProduct = Product & {
  category: { name: string; slug: string } | null;
  variants: ProductVariant[]; images: Media[] };

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly reviews: ReviewsService,
  ) {}

  async list(shopId: string, status?: ProductStatus) {
    const products = await this.prisma.product.findMany({
      where: { shopId, status: status ?? { not: 'archived' } },
      include,
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
    return products.map(sellerView);
  }

  async get(shopId: string, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, shopId }, include });
    if (!product) throw productNotFound();
    return sellerView(product);
  }

  async create(shopId: string, user: User, input: CreateProductInput) {
    const { imageIds, variants, ...fields } = input;
    checkComparePrice(fields.price, fields.comparePrice);
    return this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      await this.requireRoom(tx, shopId, 1);
      await checkCategory(tx, shopId, fields.categoryId);
      const product = await tx.product.create({
        data: {
          ...fields,
          shopId,
          slug: await freeSlug(tx, shopId, fields.name),
          variants: {
            create: variants.map((v, position) => ({
              shopId,
              name: v.name,
              price: v.price,
              stock: v.stock ?? null,
              position,
            })),
          },
        },
      });
      await setImages(tx, shopId, product.id, imageIds);
      await tx.auditLog.create({
        data: { shopId, actorId: user.id, action: 'product.created', entity: 'product', entityId: product.id },
      });
      return sellerView(await tx.product.findUniqueOrThrow({ where: { id: product.id }, include }));
    });
  }

  async update(shopId: string, user: User, id: string, input: UpdateProductInput) {
    const { imageIds, variants, ...fields } = input;
    return this.prisma.$transaction(async (tx) => {
      // Orders take the same lock, so stock can't change halfway through this edit.
      await lockShop(tx, shopId);
      const current = await tx.product.findFirst({ where: { id, shopId }, include: { variants: true } });
      if (!current) throw productNotFound();
      if (current.status !== 'archived' && fields.status !== 'archived') await this.plans.requireEditable(shopId, current, tx);
      if (current.status === 'archived' && fields.status && fields.status !== 'archived') await this.requireRoom(tx, shopId, 1);
      checkComparePrice(
        fields.price ?? current.price,
        fields.comparePrice === undefined ? current.comparePrice : fields.comparePrice,
      );
      await checkCategory(tx, shopId, fields.categoryId);
      await tx.product.update({ where: { id }, data: fields });

      if (variants) {
        const known = new Set(current.variants.map((v) => v.id));
        if (variants.some((v) => v.id && !known.has(v.id))) {
          throw new BadRequestException({
            error: 'unknown_variant',
            message: 'These options changed somewhere else. Reload the page and try again.',
          });
        }
        const keep = variants.flatMap((v) => (v.id ? [v.id] : []));
        await tx.productVariant.deleteMany({ where: { productId: id, id: { notIn: keep } } });
        for (const [position, v] of variants.entries()) {
          const data = { name: v.name, price: v.price, stock: v.stock, position };
          if (v.id) await tx.productVariant.update({ where: { id: v.id }, data });
          else await tx.productVariant.create({ data: { ...data, shopId, productId: id } });
        }
      }
      if (imageIds) await setImages(tx, shopId, id, imageIds);
      if (fields.status && fields.status !== current.status) {
        await tx.auditLog.create({
          data: {
            shopId,
            actorId: user.id,
            action: 'product.status_changed',
            entity: 'product',
            entityId: id,
            data: { from: current.status, to: fields.status },
          },
        });
      }
      return sellerView(await tx.product.findUniqueOrThrow({ where: { id }, include }));
    });
  }

  private async requireRoom(tx: Prisma.TransactionClient, shopId: string, adding: number) {
    const current = await tx.product.count({ where: { shopId, status: { not: 'archived' } } });
    await this.plans.requireRoom(shopId, 'products', current + adding, tx);
  }

  /** Adds many products at once. Either all of them are added or none. */
  async importMany(shopId: string, user: User, { products, show }: ImportProductsInput) {
    return this.prisma.$transaction(
      async (tx) => {
        await lockShop(tx, shopId);
        await this.requireRoom(tx, shopId, products.length);
        const categories = await ensureCategories(tx, shopId, products.flatMap((p) => p.category ?? []));
        for (const { category, variants, ...fields } of products) {
          await tx.product.create({
            data: {
              ...fields,
              shopId,
              slug: await freeSlug(tx, shopId, fields.name),
              status: show ? 'active' : 'draft',
              categoryId: category ? categories.get(category.toLowerCase()) : null,
              variants: {
                create: variants.map((v, position) => ({ shopId, name: v.name, price: v.price, stock: v.stock ?? null, position })),
              },
            },
          });
        }
        await tx.auditLog.create({
          data: { shopId, actorId: user.id, action: 'product.imported', entity: 'shop', entityId: shopId, data: { count: products.length } },
        });
        return { added: products.length };
      },
      { timeout: 30_000 },
    );
  }

  /** What buyers see. Only active products of active shops. */
  async publicList(subdomain: string, { category = '', q = '', ids, page = 1 }: Partial<BrowseInput> = {}) {
    const words = q.split(/\s+/).filter(Boolean).slice(0, 6);
    const where: Prisma.ProductWhereInput = {
      status: 'active',
      shop: { subdomain: subdomain.toLowerCase(), ...OPEN },
      ...(category ? { category: { slug: category } } : {}),
      ...(ids ? { id: { in: ids } } : {}),
      AND: words.map((w) => ({ OR: [{ name: { contains: w, mode: 'insensitive' } }, { category: { name: { contains: w, mode: 'insensitive' } } }] })),
    };
    const [total, products] = await Promise.all([
      this.prisma.product.count({ where }),
      // An import gives many products the same time, so the id decides between them.
      this.prisma.product.findMany({ where, include: forBuyers, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: SHOP_PAGE, skip: (page - 1) * SHOP_PAGE }),
    ]);
    const ratings = await this.reviews.ratings(products.map((p) => p.id));
    return { products: products.map((p) => ({ ...buyerView(p), rating: ratings.get(p.id) ?? null })), total, pages: Math.max(1, Math.ceil(total / SHOP_PAGE)) };
  }

  /** A sitemap holds 50,000 addresses at most. */
  async publicLinks(subdomain: string): Promise<string[]> {
    const products = await this.prisma.product.findMany({ where: { status: 'active', shop: { subdomain: subdomain.toLowerCase(), ...OPEN } }, select: { slug: true }, orderBy: { createdAt: 'desc' }, take: 40_000 });
    return products.map((p) => p.slug);
  }

  /** The buyer's view of any product, live or not, for the page editor's preview. */
  async buyerPreview(shopId: string, id: string) {
    const product = await this.prisma.product.findFirst({ where: { id, shopId }, include: forBuyers });
    if (!product) throw productNotFound();
    return this.withReviews(product);
  }

  private async withReviews(product: Parameters<typeof buyerView>[0]) {
    const [ratings, reviews] = await Promise.all([this.reviews.ratings([product.id]), this.reviews.latest(product.id)]);
    return { ...buyerView(product), rating: ratings.get(product.id) ?? null, reviews };
  }

  async publicGet(subdomain: string, slug: string) {
    const product = await this.prisma.product.findFirst({
      where: { slug, status: 'active', shop: { subdomain: subdomain.toLowerCase(), ...OPEN } },
      include: forBuyers,
    });
    if (!product) throw productNotFound();
    return this.withReviews(product);
  }
}

function sellerView(p: FullProduct) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    price: p.price,
    comparePrice: p.comparePrice,
    cost: p.cost,
    stock: p.stock,
    status: p.status,
    categoryId: p.categoryId,
    category: p.category?.name ?? null,
    images: p.images.map(imageView),
    variants: p.variants.map((v) => ({ id: v.id, name: v.name, price: v.price, stock: v.stock })),
    createdAt: p.createdAt,
  };
}

/** Exact stock stays private: buyers only learn how many they can order. */
function buyerView(p: FullProduct & { shop: { maxPerOrder: number | null } }) {
  const most = Math.min(MAX_QUANTITY, p.shop.maxPerOrder ?? MAX_QUANTITY);
  const orderable = (stock: number | null) => Math.min(stock ?? most, most);
  const variants = p.variants.map((v) => ({
    id: v.id,
    name: v.name,
    price: v.price ?? p.price,
    maxQuantity: orderable(v.stock),
  }));
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    price: p.price,
    comparePrice: p.comparePrice,
    category: p.category?.slug ?? null,
    images: p.images.map(imageView),
    variants,
    maxQuantity: variants.length ? Math.max(...variants.map((v) => v.maxQuantity)) : orderable(p.stock),
  };
}

function productNotFound() {
  return new NotFoundException({ error: 'product_not_found', message: 'Product not found.' });
}

async function checkCategory(tx: Prisma.TransactionClient, shopId: string, id?: string | null) {
  if (id && !(await tx.category.count({ where: { id, shopId } }))) {
    throw new BadRequestException({ error: 'unknown_category', message: 'This category was removed. Choose another.' });
  }
}

function checkComparePrice(price: number, comparePrice: number | null) {
  if (comparePrice != null && comparePrice <= price) {
    throw new BadRequestException({
      error: 'invalid_input',
      fields: [{ field: 'comparePrice', message: 'The old price must be higher than the selling price.' }],
    });
  }
}

/** "Red Saree" → "red-saree", then "red-saree-2". Names with no Latin letters get a short random slug. */
async function freeSlug(tx: Prisma.TransactionClient, shopId: string, name: string): Promise<string> {
  const base = suggestSubdomain(name) || `item-${randomBytes(3).toString('hex')}`;
  const taken = new Set(
    (await tx.product.findMany({ where: { shopId, slug: { startsWith: base } }, select: { slug: true } })).map(
      (p) => p.slug,
    ),
  );
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}

/** Makes the product's photos exactly these, in this order. Only the shop's own free photos can be used. */
async function setImages(tx: Prisma.TransactionClient, shopId: string, productId: string, imageIds: string[]) {
  const ids = [...new Set(imageIds)];
  const usable = await tx.media.count({
    where: { id: { in: ids }, shopId, OR: [{ productId: null }, { productId }] },
  });
  if (usable !== ids.length) {
    throw new BadRequestException({ error: 'unknown_image', message: 'A photo is missing. Upload it again.' });
  }
  await tx.media.updateMany({ where: { productId, id: { notIn: ids } }, data: { productId: null } });
  for (const [position, id] of ids.entries()) {
    await tx.media.update({ where: { id }, data: { productId, position } });
  }
}
