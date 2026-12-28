import { Injectable } from '@nestjs/common';
import type { User } from '@sellora/db';
import { districtName, toCsv, type ExportKind } from '@sellora/shared';
import { Readable } from 'node:stream';
import { config } from '../config';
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

  /** Everything the shop has, as one JSON file. Written piece by piece, because a shop can have very many orders. */
  async all(shopId: string, user: User): Promise<Readable> {
    await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'data.exported', entity: 'shop', entityId: shopId, data: { kind: 'all' } } });
    return Readable.from(this.pieces(shopId));
  }

  private async *pieces(shopId: string) {
    const photo = (key: string) => `${config().MEDIA_PUBLIC_URL}/${key}.jpg`;
    const { id: _id, status: _status, deleteAt: _deleteAt, lastOrderNumber: _last, ...shop } = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    yield `{"note":"Amounts are in paisa (100 paisa = 1 taka). Times are UTC.","shop":${JSON.stringify(shop)}`;
    const where = { shopId };
    const small = {
      categories: () => this.prisma.category.findMany({ where, select: { name: true, slug: true } }),
      products: async () =>
        (await this.prisma.product.findMany({ where, include: { variants: true, images: { orderBy: { position: 'asc' } }, category: { select: { name: true } } } })).map(({ images, category, brief: _brief, briefKey: _key, ...p }) => ({ ...p, category: category?.name ?? null, photos: images.map((m) => photo(m.key)) })),
      pages: () => this.prisma.page.findMany({ where, select: { key: true, productId: true, draft: true, publishedVersion: { select: { spec: true, createdAt: true } } } }),
      posts: () => this.prisma.post.findMany({ where, omit: { shopId: true } }),
      discounts: () => this.prisma.discount.findMany({ where, omit: { shopId: true } }),
      reviews: () => this.prisma.review.findMany({ where, omit: { shopId: true } }),
      blocklist: () => this.prisma.block.findMany({ where, omit: { shopId: true } }),
      campaigns: () => this.prisma.campaign.findMany({ where, omit: { shopId: true, createdById: true, requestId: true } }),
      comments: () => this.prisma.comment.findMany({ where, omit: { shopId: true } }),
      payments: () => this.prisma.payment.findMany({ where, omit: { shopId: true, shopName: true, createdById: true } }),
    };
    for (const [name, read] of Object.entries(small)) yield `,"${name}":${JSON.stringify(await read())}`;
    const page = (after?: string) => ({ where, orderBy: { id: 'asc' as const }, take: BATCH, ...(after ? { cursor: { id: after }, skip: 1 } : {}) });
    const large = {
      customers: (after?: string) => this.prisma.customer.findMany({ ...page(after), omit: { shopId: true } }),
      orders: (after?: string) => this.prisma.order.findMany({ ...page(after), omit: { shopId: true }, include: { items: true, shipments: { select: { provider: true, trackingCode: true, status: true } } } }),
      messages: (after?: string) => this.prisma.message.findMany({ ...page(after), omit: { shopId: true }, include: { conversation: { select: { kind: true, contact: true, name: true } } } }),
    };
    for (const [name, read] of Object.entries(large)) {
      yield `,"${name}":[`;
      for (let after: string | undefined, first = true; ; first = false) {
        const rows = await read(after);
        if (rows.length) yield (first ? '' : ',') + rows.map((r) => JSON.stringify(r)).join(',');
        if (rows.length < BATCH) break;
        after = rows.at(-1)!.id;
      }
      yield ']';
    }
    yield '}';
  }

  async csv(shopId: string, user: User, kind: Exclude<ExportKind, 'all'>): Promise<string> {
    const rows = await this[kind](shopId);
    await this.prisma.auditLog.create({
      data: { shopId, actorId: user.id, action: 'data.exported', entity: 'shop', entityId: shopId, data: { kind, rows: rows.length - 1 } },
    });
    return toCsv(rows);
  }

  private async orders(shopId: string) {
    const rows: (string | number | null)[][] = [
      ['Order', 'Date', 'Status', 'Name', 'Phone', 'Address', 'Area', 'District', 'Items', 'Subtotal', 'Delivery', 'Discount', 'Total', 'Note'],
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
        rows.push([o.number, dhaka(o.createdAt), o.status, o.name, phone(o.phone), o.address, o.area, districtName(o.district), items, taka(o.subtotal), taka(o.deliveryCharge), taka(o.discount), taka(o.total), o.note]);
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
      ['Name', 'Price', 'Old price', 'Cost', 'Stock', 'Category', 'Option', 'Description'],
      ...products.flatMap((p) => {
        const row = (price: number, stock: number | null, option: string) => [p.name, taka(price), taka(p.comparePrice), taka(p.cost), stock, p.category?.name ?? '', option, p.description];
        return p.variants.length ? p.variants.map((v) => row(v.price ?? p.price, v.stock, v.name)) : [row(p.price, p.stock, '')];
      }),
    ];
  }
}
