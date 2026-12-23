import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Order, type OrderSource, type User } from '@sellora/db';
import {
  MAX_ORDER_TOTAL,
  MAX_QUANTITY,
  canMoveOrder,
  deliveryCharge,
  isBlocked,
  needsCode,
  normalizeBdPhone,
  scoreOrder,
  successRate,
  type ListOrdersInput,
  type ManualOrderInput,
  type MoveOrderInput,
  type OrderRules,
  type StorefrontOrderInput,
} from '@sellora/shared';
import { HistoryService } from '../checks/history.service';
import { IncompleteService } from '../checks/incomplete.service';
import { CodesService } from '../codes/codes.service';
import { lockShop } from '../common/lock';
import { OTP_TTL_MINUTES } from '../config';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 25;
const DAY = 24 * 60 * 60_000;
/** Bangladesh is UTC+6 all year. */
const DHAKA_OFFSET = 6 * 60 * 60_000;

type Placement = {
  source: OrderSource;
  actor?: User;
  /** How the storefront form was filled in. */
  form?: { bot: boolean; elapsedMs: number | null };
  /** When a phone code is needed, and the correct one the buyer gave. */
  code?: { rules: Pick<OrderRules, 'verifyMode' | 'verifyAbove'>; id: string | null };
};

/** Thrown inside the transaction, so the stock taken so far goes back. */
class CodeNeeded extends Error {}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodesService,
    private readonly history: HistoryService,
  ) {}

  async placeFromStorefront(subdomain: string, { code, extra, elapsedMs, ...input }: StorefrontOrderInput) {
    const shop = await this.prisma.shop.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      include: { blocklist: true },
    });
    if (!shop || shop.status !== 'active') {
      throw new NotFoundException({ error: 'shop_not_found', message: 'This shop is not available.' });
    }
    const repeat = await this.prisma.order.findUnique({
      where: { shopId_idempotencyKey: { shopId: shop.id, idempotencyKey: input.idempotencyKey } },
    });
    if (repeat) return receipt(repeat);

    if (shop.blockAction === 'refuse' && isBlocked(shop.blocklist, input)) {
      throw new ForbiddenException({
        error: 'refused',
        message: "The shop can't take this order online. Please call the shop.",
      });
    }
    const quantity = input.items.reduce((n, i) => n + i.quantity, 0);
    if (shop.maxPerOrder != null && quantity > shop.maxPerOrder) {
      throw new BadRequestException({
        error: 'order_limit',
        message: `This shop takes up to ${shop.maxPerOrder} items in one order.`,
        limit: shop.maxPerOrder,
      });
    }

    const target = { phone: input.phone, purpose: 'order' as const, shopId: shop.id };
    const codeId = code ? await this.codes.check(target, code) : null;
    if (code && !codeId) throw wrongCode();
    const rules = {
      verifyMode: codeId || (await this.codes.canAskBuyers(shop.id)) ? shop.verifyMode : ('off' as const),
      verifyAbove: shop.verifyAbove,
    };
    try {
      return receipt(
        await this.place(shop.id, input, {
          source: 'storefront',
          form: { bot: extra !== '', elapsedMs },
          code: { rules, id: codeId },
        }),
      );
    } catch (e) {
      if (!(e instanceof CodeNeeded)) throw e;
      await this.codes.send(target, (c) => `${c} is your code to confirm your order at ${shop.name}. It expires in ${OTP_TTL_MINUTES} minutes.`);
      throw new ConflictException({ error: 'verify_phone', message: 'We sent a code to your phone to confirm this order.' });
    }
  }

  /**
   * Creates an order. Prices and the delivery charge always come from the database,
   * never from the buyer's form, and stock is taken in the same transaction.
   */
  async place(shopId: string, input: ManualOrderInput, { source, actor, form, code }: Placement) {
    return this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);

      const repeat = await tx.order.findUnique({
        where: { shopId_idempotencyKey: { shopId, idempotencyKey: input.idempotencyKey } },
      });
      if (repeat) return repeat;

      const lines = mergeLines(input.items);
      const productIds = [...new Set(lines.map((l) => l.productId))];
      const products = await tx.product.findMany({
        where: { shopId, status: 'active', id: { in: productIds } },
        include: { variants: true },
      });

      const items = [];
      for (const line of lines) {
        const product = products.find((p) => p.id === line.productId);
        if (!product) {
          throw new ConflictException({
            error: 'product_unavailable',
            message: 'This product is no longer available.',
            productId: line.productId,
          });
        }
        const variant = product.variants.find((v) => v.id === line.variantId);
        if (product.variants.length ? !variant : line.variantId) {
          throw new BadRequestException({ error: 'choose_option', message: `Choose an option for ${product.name}.` });
        }
        const where = { stock: { gte: line.quantity } };
        const data = { stock: { decrement: line.quantity } };
        const stock = variant ? variant.stock : product.stock;
        if (stock != null) {
          const taken = variant
            ? await tx.productVariant.updateMany({ where: { id: variant.id, ...where }, data })
            : await tx.product.updateMany({ where: { id: product.id, ...where }, data });
          if (!taken.count) {
            throw new ConflictException({
              error: 'out_of_stock',
              message: stock > 0 ? `Only ${stock} left of ${product.name}.` : `${product.name} is out of stock.`,
              left: stock,
              product: product.name,
            });
          }
        }
        items.push({
          shopId,
          productId: product.id,
          variantId: variant?.id ?? null,
          name: product.name,
          variantName: variant?.name ?? null,
          unitPrice: variant?.price ?? product.price,
          quantity: line.quantity,
        });
      }

      const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
      if (subtotal > MAX_ORDER_TOTAL) {
        throw new BadRequestException({ error: 'order_too_large', message: 'This order is too large to place online.' });
      }

      const customer = await tx.customer.upsert({
        where: { shopId_phone: { shopId, phone: input.phone } },
        create: { shopId, phone: input.phone, name: input.name },
        update: { name: input.name },
      });
      const recent = { shopId, customerId: customer.id, createdAt: { gte: new Date(Date.now() - DAY) } };
      const [sameProduct, ordersToday, ended, everywhere, blocklist] = [
        await tx.order.count({
          where: { ...recent, status: { not: 'cancelled' }, items: { some: { productId: { in: productIds } } } },
        }),
        await tx.order.count({ where: recent }),
        await this.ended(tx, shopId, customer.id),
        await this.history.find(tx, input.phone),
        await tx.block.findMany({ where: { shopId } }),
      ];
      const risk = scoreOrder({
        blocked: isBlocked(blocklist, input),
        bot: form?.bot ?? false,
        elapsedMs: form?.elapsedMs ?? null,
        sameProductToday: sameProduct > 0,
        ordersToday: ordersToday + 1,
        here: ended,
        everywhere,
        phoneVerified: !!code?.id,
      });

      const shop = await tx.shop.update({ where: { id: shopId }, data: { lastOrderNumber: { increment: 1 } } });
      const charge = input.deliveryCharge ?? deliveryCharge(shop, input.district, subtotal);
      if (code?.id) {
        if (!(await this.codes.consume(tx, code.id))) throw wrongCode();
      } else if (code && needsCode(code.rules, risk.level, subtotal + charge)) throw new CodeNeeded();
      await tx.incompleteOrder.deleteMany({ where: { shopId, phone: input.phone } });
      return tx.order.create({
        data: {
          shopId,
          number: shop.lastOrderNumber,
          customerId: customer.id,
          source,
          name: input.name,
          phone: input.phone,
          address: input.address,
          area: input.area,
          district: input.district,
          note: input.note,
          subtotal,
          deliveryCharge: charge,
          total: subtotal + charge,
          riskLevel: risk.level,
          riskFlags: risk.reasons,
          phoneVerified: !!code?.id,
          idempotencyKey: input.idempotencyKey,
          items: { create: items },
          events: { create: { shopId, status: 'new', actorId: actor?.id } },
        },
      });
    });
  }

  async list(shopId: string, { status, search, page, check }: ListOrdersInput) {
    const match: Prisma.OrderWhereInput = { shopId, ...searchFilter(search) };
    const toCheck: Prisma.OrderWhereInput = { ...match, ...TO_CHECK };
    const where: Prisma.OrderWhereInput = check ? toCheck : status ? { ...match, status } : match;
    const [orders, total, groups, checks] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { items: true },
        orderBy: { number: 'desc' },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({ by: ['status'], where: match, _count: true }),
      this.prisma.order.count({ where: toCheck }),
    ]);
    return {
      orders: orders.map((o) => ({
        id: o.id,
        number: o.number,
        status: o.status,
        source: o.source,
        name: o.name,
        phone: o.phone,
        district: o.district,
        total: o.total,
        riskLevel: o.riskLevel,
        riskFlags: o.riskFlags,
        phoneVerified: o.phoneVerified,
        createdAt: o.createdAt,
        summary: o.items.map((i) => ({ name: i.name, variantName: i.variantName, quantity: i.quantity })),
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      counts: Object.fromEntries(groups.map((g) => [g.status, g._count])),
      toCheck: checks,
    };
  }

  async get(shopId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, shopId },
      include: { items: true, events: { orderBy: { createdAt: 'asc' } } },
    });
    if (!order) throw orderNotFound();
    const history = await this.prisma.order.groupBy({
      by: ['status'],
      where: { shopId, customerId: order.customerId, id: { not: id } },
      _count: true,
    });
    const count = (s: string) => history.find((h) => h.status === s)?._count ?? 0;
    const everywhere = await this.history.find(this.prisma, order.phone);
    const { idempotencyKey: _key, shopId: _shop, items, events, ...rest } = order;
    return {
      ...rest,
      items: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        name: i.name,
        variantName: i.variantName,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
      })),
      events: events.map((e) => ({ id: e.id, status: e.status, note: e.note, createdAt: e.createdAt })),
      /** This buyer's other orders in this shop. */
      customer: {
        otherOrders: history.reduce((n, h) => n + h._count, 0),
        delivered: count('delivered'),
        returned: count('returned'),
        cancelled: count('cancelled'),
      },
      /** Across all shops, as a percentage only. Null until there is enough history to mean something. */
      successRate: successRate(everywhere),
    };
  }

  /** Moves an order one step. Cancelled and returned orders put their stock back. */
  async move(shopId: string, user: User, id: string, { status: to, note }: MoveOrderInput) {
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const order = await tx.order.findFirst({ where: { id, shopId }, include: { items: true } });
      if (!order) throw orderNotFound();
      if (!canMoveOrder(order.status, to)) {
        throw new ConflictException({
          error: 'invalid_move',
          message: `This order is ${order.status}, so it can't be marked ${to}. Reload to see the latest status.`,
        });
      }
      await tx.order.update({
        where: { id },
        data: { status: to, events: { create: { shopId, status: to, note, actorId: user.id } } },
      });
      await this.history.record(tx, order.phone, order.status, to);
      if (to === 'cancelled' || to === 'returned') {
        for (const item of order.items) {
          const where = { shopId, stock: { not: null } };
          const data = { stock: { increment: item.quantity } };
          if (item.variantId) await tx.productVariant.updateMany({ where: { id: item.variantId, ...where }, data });
          // A line that had an option which was since deleted has no stock to return to.
          else if (item.productId && !item.variantName) {
            await tx.product.updateMany({ where: { id: item.productId, ...where }, data });
          }
        }
      }
    });
    return this.get(shopId, id);
  }

  /** Numbers for the console home page. "Today" is the day in Dhaka. */
  async overview(shopId: string) {
    const now = Date.now() + DHAKA_OFFSET;
    const today = new Date(now - (now % DAY) - DHAKA_OFFSET);
    const [newOrders, todayTotals, toShip, activeProducts, toCheck, incomplete] = await Promise.all([
      this.prisma.order.count({ where: { shopId, status: 'new' } }),
      this.prisma.order.aggregate({
        where: { shopId, createdAt: { gte: today }, status: { not: 'cancelled' } },
        _count: true,
        _sum: { total: true },
      }),
      this.prisma.order.count({ where: { shopId, status: { in: ['confirmed', 'packed'] } } }),
      this.prisma.product.count({ where: { shopId, status: 'active' } }),
      this.prisma.order.count({ where: { shopId, ...TO_CHECK } }),
      this.prisma.incompleteOrder.count({ where: IncompleteService.waiting(shopId) }),
    ]);
    return {
      newOrders,
      toShip,
      ordersToday: todayTotals._count,
      salesToday: todayTotals._sum.total ?? 0,
      activeProducts,
      toCheck,
      incomplete,
    };
  }

  /** How this buyer's earlier orders in this shop ended. */
  private async ended(tx: Prisma.TransactionClient, shopId: string, customerId: string) {
    const groups = await tx.order.groupBy({
      by: ['status'],
      where: { shopId, customerId, status: { in: ['delivered', 'returned'] } },
      _count: true,
    });
    const count = (status: string) => groups.find((g) => g.status === status)?._count ?? 0;
    return { delivered: count('delivered'), returned: count('returned') };
  }
}

/** New orders worth a call before they are confirmed. */
const TO_CHECK = { status: 'new', riskLevel: { in: ['medium', 'high'] } } satisfies Prisma.OrderWhereInput;

/** What the buyer sees after ordering. */
function receipt(order: Order) {
  return {
    number: order.number,
    subtotal: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    total: order.total,
  };
}

function wrongCode() {
  return new BadRequestException({ error: 'wrong_code', message: 'That code is wrong or has expired.' });
}

function orderNotFound() {
  return new NotFoundException({ error: 'order_not_found', message: 'Order not found.' });
}

/** The same product and option twice in one order becomes one line. */
function mergeLines(items: ManualOrderInput['items']) {
  const merged = new Map<string, ManualOrderInput['items'][number]>();
  for (const item of items) {
    const key = `${item.productId}:${item.variantId ?? ''}`;
    const quantity = (merged.get(key)?.quantity ?? 0) + item.quantity;
    if (quantity > MAX_QUANTITY) {
      throw new BadRequestException({ error: 'too_many', message: `Order up to ${MAX_QUANTITY} of one item.` });
    }
    merged.set(key, { ...item, quantity });
  }
  return [...merged.values()];
}

/** Finds by order number, phone (typed any way) or part of the buyer's name. */
function searchFilter(search: string): Prisma.OrderWhereInput {
  if (!search) return {};
  const or: Prisma.OrderWhereInput[] = [{ name: { contains: search, mode: 'insensitive' } }];
  const digits = search.replace(/^#/, '');
  if (/^\d{1,9}$/.test(digits)) or.push({ number: Number(digits) });
  const phone = normalizeBdPhone(search);
  if (phone) or.push({ phone });
  else if (/^\d{4,}$/.test(digits)) or.push({ phone: { contains: digits } });
  return { OR: or };
}
