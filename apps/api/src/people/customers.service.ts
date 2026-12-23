import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@sellora/db';
import { normalizeBdPhone, toAsciiDigits, type ListCustomersInput } from '@sellora/shared';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 30;

type Row = {
  id: string;
  name: string;
  phone: string;
  orders: number;
  delivered: number;
  returned: number;
  spent: bigint;
  lastOrderAt: Date;
  total: number;
};

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Buyers with totals from their orders. "Spent" counts delivered orders only, as cash on delivery is paid then. */
  async list(shopId: string, { search, sort, page }: ListCustomersInput, pageSize = PAGE_SIZE) {
    const phone = normalizeBdPhone(search);
    const digits = toAsciiDigits(search).replace(/\D/g, '');
    const like = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
    const match = !search
      ? Prisma.empty
      : phone
        ? Prisma.sql`AND c.phone = ${phone}`
        : digits.length >= 4
          ? Prisma.sql`AND c.phone LIKE ${`%${digits}%`}`
          : Prisma.sql`AND c.name ILIKE ${like}`;
    const order = { recent: Prisma.sql`"lastOrderAt"`, orders: Prisma.sql`orders`, spent: Prisma.sql`spent` }[sort];
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT c.id, c.name, c.phone,
        count(o.id)::int AS orders,
        (count(o.id) FILTER (WHERE o.status = 'delivered'))::int AS delivered,
        (count(o.id) FILTER (WHERE o.status = 'returned'))::int AS returned,
        coalesce(sum(o.total) FILTER (WHERE o.status = 'delivered'), 0) AS spent,
        max(o."createdAt") AS "lastOrderAt",
        (count(*) OVER ())::int AS total
      FROM customers c JOIN orders o ON o."customerId" = c.id
      WHERE c."shopId" = ${shopId} ${match}
      GROUP BY c.id
      ORDER BY ${order} DESC, c.id
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`;
    const total = rows[0]?.total ?? 0;
    return {
      customers: rows.map(({ total: _, spent, ...r }) => ({ ...r, spent: Number(spent) })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  /** When a buyer asks for it on the phone. Only buyers themselves can switch offers on. */
  async stopOffers(shopId: string, id: string) {
    await this.prisma.customer.updateMany({ where: { id, shopId, offersStoppedAt: null }, data: { offersStoppedAt: new Date() } });
    return this.get(shopId, id);
  }

  async get(shopId: string, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, shopId },
      include: { orders: { orderBy: { number: 'desc' }, take: 100, include: { items: true } } },
    });
    if (!customer) throw new NotFoundException({ error: 'customer_not_found', message: 'Customer not found.' });
    const { orders } = customer;
    const count = (status: string) => orders.filter((o) => o.status === status).length;
    return {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      since: customer.createdAt,
      /** Whether they want offers on WhatsApp. */
      offers: customer.offersStoppedAt ? 'stopped' : customer.offersAt ? 'yes' : 'no',
      delivered: count('delivered'),
      returned: count('returned'),
      spent: orders.filter((o) => o.status === 'delivered').reduce((n, o) => n + o.total, 0),
      /** The address on the newest order. */
      address: orders[0] ? { address: orders[0].address, area: orders[0].area, district: orders[0].district } : null,
      orders: orders.map((o) => ({
        id: o.id,
        number: o.number,
        status: o.status,
        total: o.total,
        createdAt: o.createdAt,
        items: o.items.map((i) => `${i.quantity} × ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', '),
      })),
    };
  }
}
