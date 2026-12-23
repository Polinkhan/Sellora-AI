import { Injectable, NotFoundException } from '@nestjs/common';
import type { IncompleteOrder, Prisma } from '@sellora/db';
import type { SaveIncompleteInput } from '@sellora/shared';
import { OPEN } from '../common/open';
import { INCOMPLETE_KEEP_DAYS } from '../config';
import { PrismaService } from '../prisma/prisma.service';

const MINUTE = 60_000;
/** Someone who typed a moment ago is probably still filling in the form. */
const QUIET = 10 * MINUTE;
const KEEP = INCOMPLETE_KEEP_DAYS * 24 * 60 * MINUTE;
const MAX_PER_SHOP = 500;
const ago = (ms: number) => new Date(Date.now() - ms);

/** Buyers who left their phone number but didn't finish the order, so the seller can call. */
@Injectable()
export class IncompleteService {
  constructor(private readonly prisma: PrismaService) {}

  /** Called while a buyer types. It never fails visibly: this must not get in the way of an order. */
  async save(subdomain: string, { phone, name, items }: SaveIncompleteInput): Promise<void> {
    const shop = await this.prisma.shop.findFirst({
      where: { subdomain: subdomain.toLowerCase(), ...OPEN, saveIncomplete: true },
      select: { id: true },
    });
    if (!shop) return;
    const shopId = shop.id;
    const [blocked, ordered, products, existing, total] = await Promise.all([
      this.prisma.block.count({ where: { shopId, kind: 'phone', value: phone } }),
      // The form's last save can arrive just after the order itself.
      this.prisma.order.count({ where: { shopId, phone, createdAt: { gte: ago(QUIET) } } }),
      this.prisma.product.findMany({
        where: { shopId, status: 'active', id: { in: items.map((i) => i.productId) } },
        select: { id: true },
      }),
      this.prisma.incompleteOrder.count({ where: { shopId, phone } }),
      this.prisma.incompleteOrder.count({ where: { shopId } }),
    ]);
    const real = items.filter((i) => products.some((p) => p.id === i.productId));
    if (blocked || ordered || !real.length || (!existing && total >= MAX_PER_SHOP)) return;
    await this.prisma.incompleteOrder.upsert({
      where: { shopId_phone: { shopId, phone } },
      create: { shopId, phone, name, items: real },
      update: { name, items: real },
    });
  }

  async list(shopId: string) {
    const rows = await this.prisma.incompleteOrder.findMany({
      where: { shopId, updatedAt: { lt: ago(QUIET), gte: ago(KEEP) } },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });
    return this.view(shopId, rows);
  }

  async get(shopId: string, id: string) {
    const row = await this.find(shopId, id);
    return (await this.view(shopId, [row]))[0];
  }

  async setCalled(shopId: string, id: string, called: boolean) {
    const row = await this.find(shopId, id);
    // updatedAt means "last typed", so noting a call must not change it.
    await this.prisma.incompleteOrder.update({
      where: { id },
      data: { calledAt: called ? new Date() : null, updatedAt: row.updatedAt },
    });
    return this.get(shopId, id);
  }

  async remove(shopId: string, id: string): Promise<void> {
    await this.prisma.incompleteOrder.deleteMany({ where: { id, shopId } });
  }

  static waiting(shopId: string): Prisma.IncompleteOrderWhereInput {
    return { shopId, calledAt: null, updatedAt: { lt: ago(QUIET), gte: ago(KEEP) } };
  }

  private async find(shopId: string, id: string) {
    const row = await this.prisma.incompleteOrder.findFirst({ where: { id, shopId } });
    if (!row) {
      throw new NotFoundException({ error: 'incomplete_not_found', message: 'This buyer has ordered, or was removed.' });
    }
    return row;
  }

  /** Adds today's product names and prices. */
  private async view(shopId: string, rows: IncompleteOrder[]) {
    const lines = (row: IncompleteOrder) => row.items as SaveIncompleteInput['items'];
    const ids = [...new Set(rows.flatMap((r) => lines(r).map((i) => i.productId)))];
    const products = await this.prisma.product.findMany({
      where: { shopId, id: { in: ids } },
      include: { variants: true },
    });
    return rows.map((row) => ({
      id: row.id,
      phone: row.phone,
      name: row.name,
      calledAt: row.calledAt,
      lastSeenAt: row.updatedAt,
      items: lines(row).flatMap((i) => {
        const product = products.find((p) => p.id === i.productId);
        if (!product) return [];
        const variant = product.variants.find((v) => v.id === i.variantId);
        return [
          {
            productId: product.id,
            variantId: variant?.id ?? null,
            name: product.name,
            variantName: variant?.name ?? null,
            unitPrice: variant?.price ?? product.price,
            quantity: i.quantity,
          },
        ];
      }),
    }));
  }
}
