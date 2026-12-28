import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@sellora/db';
import type { ListReviewsInput, UpdateReviewInput, WriteReviewInput } from '@sellora/shared';
import { OPEN } from '../common/open';
import { imageView } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 20;
/** Shown on a product's page. */
const LATEST = 12;

/** Reviews of products by buyers who received them. The seller reads each one before others see it. */
@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Writing again replaces the first one, and the seller reads it again. */
  async write(subdomain: string, { number, phone, productId, rating, text }: WriteReviewInput) {
    const order = await this.prisma.order.findFirst({
      where: { number, phone, shop: { subdomain: subdomain.toLowerCase(), ...OPEN }, items: { some: { productId } } },
      select: { id: true, shopId: true, name: true, status: true },
    });
    if (!order) throw new NotFoundException({ error: 'order_not_found', message: 'Order not found.' });
    if (order.status !== 'delivered') throw new ForbiddenException({ error: 'not_delivered', message: 'You can write a review once the parcel has arrived.' });
    const said = { rating, text, status: 'waiting' as const, reply: '' };
    await this.prisma.review.upsert({
      where: { orderId_productId: { orderId: order.id, productId } },
      create: { ...said, shopId: order.shopId, orderId: order.id, productId, name: shortName(order.name) },
      update: { ...said, createdAt: new Date() },
    });
    return { rating, text };
  }

  async list(shopId: string, { status, page }: ListReviewsInput) {
    const where: Prisma.ReviewWhereInput = { shopId, ...(status && { status }) };
    const [reviews, total, counts, average] = await Promise.all([
      this.prisma.review.findMany({
        where,
        include: { order: { select: { number: true } }, product: { select: { name: true, images: { orderBy: { position: 'asc' }, take: 1 } } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      this.prisma.review.count({ where }),
      this.prisma.review.groupBy({ by: ['status'], where: { shopId }, _count: true }),
      this.prisma.review.aggregate({ where: { shopId }, _avg: { rating: true } }),
    ]);
    return {
      reviews: reviews.map(({ shopId: _shop, order, product, ...r }) => ({ ...r, orderNumber: order.number, product: product.name, photo: product.images[0] ? imageView(product.images[0]).thumbUrl : null })),
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
      average: average._avg.rating,
    };
  }

  async update(shopId: string, id: string, data: UpdateReviewInput) {
    const { count } = await this.prisma.review.updateMany({ where: { id, shopId }, data });
    if (!count) throw new NotFoundException({ error: 'review_not_found', message: 'The buyer took this review back.' });
    return data;
  }

  /** The stars of these products, from the reviews buyers can see. */
  async ratings(productIds: string[]) {
    if (!productIds.length) return new Map<string, { average: number; count: number }>();
    const groups = await this.prisma.review.groupBy({ by: ['productId'], where: { productId: { in: productIds }, status: 'shown' }, _avg: { rating: true }, _count: true });
    return new Map(groups.map((g) => [g.productId, { average: Math.round((g._avg.rating ?? 0) * 10) / 10, count: g._count }]));
  }

  latest(productId: string) {
    return this.prisma.review.findMany({
      where: { productId, status: 'shown' },
      select: { id: true, name: true, rating: true, text: true, reply: true, createdAt: true },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: LATEST,
    });
  }
}

/** "Md. Karim Uddin" is shown as "Karim": enough to be a person, too little to find them. */
export function shortName(name: string): string {
  const words = name.trim().split(/\s+/);
  const title = /^(md|mst|mohammad|mohammed|muhammad|mr|mrs|ms|dr|sk|মো|মোঃ|মোছাঃ|মোহাম্মদ|ডাঃ)\.?$/i;
  return words.find((w) => !title.test(w)) ?? words[0] ?? '';
}
