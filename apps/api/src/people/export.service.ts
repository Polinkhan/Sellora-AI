import { Injectable } from '@nestjs/common';
import type { User } from '@sellora/db';
import { districtName, toCsv, type ExportKind } from '@sellora/shared';
import { PrismaService } from '../prisma/prisma.service';

const taka = (paisa: number | null) => (paisa === null ? null : paisa / 100);
const dhaka = (d: Date) => new Date(d.getTime() + 6 * 60 * 60_000).toISOString().slice(0, 16).replace('T', ' ');
/** Keeps the leading zero when Excel opens the file. */
const phone = (p: string) => `${p.slice(0, 5)}-${p.slice(5)}`;
const BATCH = 1000;

/** A shop's own data as CSV. Amounts are taka and times are Dhaka time, for reading in Excel. */
@Injectable()
export class ExportService {
  constructor(private readonly prisma: PrismaService) {}

  async csv(shopId: string, user: User, kind: ExportKind): Promise<string> {
    const rows = await this[kind](shopId);
    await this.prisma.auditLog.create({
      data: { shopId, actorId: user.id, action: 'data.exported', entity: 'shop', entityId: shopId, data: { kind, rows: rows.length - 1 } },
    });
    return toCsv(rows);
  }

  private async orders(shopId: string) {
    const rows: (string | number | null)[][] = [
      ['Order', 'Date', 'Status', 'Name', 'Phone', 'Address', 'Area', 'District', 'Items', 'Subtotal', 'Delivery', 'Total', 'Note'],
    ];
    for (let below: number | undefined; ; ) {
      const orders = await this.prisma.order.findMany({
        where: { shopId, number: below === undefined ? undefined : { lt: below } },
        include: { items: true },
        orderBy: { number: 'desc' },
        take: BATCH,
      });
      for (const o of orders) {
        const items = o.items.map((i) => `${i.quantity} x ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join('; ');
        rows.push([o.number, dhaka(o.createdAt), o.status, o.name, phone(o.phone), o.address, o.area, districtName(o.district), items, taka(o.subtotal), taka(o.deliveryCharge), taka(o.total), o.note]);
      }
      if (orders.length < BATCH) return rows;
      below = orders.at(-1)!.number;
    }
  }

  private async customers(shopId: string) {
    const [customers, groups] = await Promise.all([
      this.prisma.customer.findMany({ where: { shopId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.order.groupBy({ by: ['customerId', 'status'], where: { shopId }, _count: true, _sum: { total: true } }),
    ]);
    const stats = new Map<string, { orders: number; delivered: number; returned: number; spent: number }>();
    for (const g of groups) {
      const s = stats.get(g.customerId) ?? { orders: 0, delivered: 0, returned: 0, spent: 0 };
      s.orders += g._count;
      if (g.status === 'delivered') Object.assign(s, { delivered: g._count, spent: g._sum.total ?? 0 });
      if (g.status === 'returned') s.returned = g._count;
      stats.set(g.customerId, s);
    }
    return [
      ['Name', 'Phone', 'Orders', 'Delivered', 'Returned', 'Spent', 'First order'],
      ...customers.map((c) => {
        const s = stats.get(c.id);
        return [c.name, phone(c.phone), s?.orders ?? 0, s?.delivered ?? 0, s?.returned ?? 0, taka(s?.spent ?? 0), dhaka(c.createdAt)];
      }),
    ];
  }

  /** Same columns as the import, so the file can be edited and used in another shop. */
  private async products(shopId: string) {
    const products = await this.prisma.product.findMany({
      where: { shopId, status: { not: 'archived' } },
      include: { variants: { orderBy: { position: 'asc' } }, category: true },
      orderBy: { createdAt: 'desc' },
    });
    return [
      ['Name', 'Price', 'Old price', 'Stock', 'Category', 'Option', 'Description'],
      ...products.flatMap((p) => {
        const row = (price: number, stock: number | null, option: string) => [p.name, taka(price), taka(p.comparePrice), stock, p.category?.name ?? '', option, p.description];
        return p.variants.length ? p.variants.map((v) => row(v.price ?? p.price, v.stock, v.name)) : [row(p.price, p.stock, '')];
      }),
    ];
  }
}
