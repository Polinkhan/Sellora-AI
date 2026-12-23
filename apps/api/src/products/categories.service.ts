import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '@sellora/db';
import { MAX_CATEGORIES, suggestSubdomain, type CategoriesInput } from '@sellora/shared';
import { randomBytes } from 'node:crypto';
import { lockShop } from '../common/lock';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(shopId: string) {
    const categories = await this.prisma.category.findMany({
      where: { shopId },
      orderBy: { position: 'asc' },
      include: { _count: { select: { products: { where: { status: { not: 'archived' } } } } } },
    });
    return categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, products: c._count.products }));
  }

  /** Makes the shop's categories exactly these, in this order. Products of a removed one stay, without a category. */
  async save(shopId: string, { categories }: CategoriesInput) {
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const keep = categories.flatMap((c) => (c.id ? [c.id] : []));
      if ((await tx.category.count({ where: { shopId, id: { in: keep } } })) !== new Set(keep).size) {
        throw new BadRequestException({
          error: 'unknown_category',
          message: 'The categories changed somewhere else. Reload the page and try again.',
        });
      }
      await tx.category.deleteMany({ where: { shopId, id: { notIn: keep } } });
      for (const [position, { id, name }] of categories.entries()) {
        if (id) await tx.category.update({ where: { id }, data: { name, position } });
        else await tx.category.create({ data: { shopId, name, position, slug: await freeCategorySlug(tx, shopId, name) } });
      }
    });
    return this.list(shopId);
  }
}

/** Ids for these names, creating the categories that don't exist. Call it with the shop locked. */
export async function ensureCategories(
  tx: Prisma.TransactionClient,
  shopId: string,
  names: string[],
): Promise<Map<string, string>> {
  const existing = await tx.category.findMany({ where: { shopId }, orderBy: { position: 'asc' } });
  const ids = new Map(existing.map((c) => [c.name.toLowerCase(), c.id]));
  for (const name of names) {
    if (ids.has(name.toLowerCase())) continue;
    if (ids.size >= MAX_CATEGORIES) {
      throw new BadRequestException({ error: 'too_many_categories', message: `A shop can have up to ${MAX_CATEGORIES} categories.` });
    }
    const created = await tx.category.create({
      data: { shopId, name, position: ids.size, slug: await freeCategorySlug(tx, shopId, name) },
    });
    ids.set(name.toLowerCase(), created.id);
  }
  return ids;
}

async function freeCategorySlug(tx: Prisma.TransactionClient, shopId: string, name: string): Promise<string> {
  const base = suggestSubdomain(name) || `group-${randomBytes(3).toString('hex')}`;
  const rows = await tx.category.findMany({ where: { shopId, slug: { startsWith: base } }, select: { slug: true } });
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
}
