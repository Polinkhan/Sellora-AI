import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Order, type OrderItem, type OrderSource, type OrderStatus, type Shipment, type User } from '@sellora/db';
import {
  COURIER_NAMES,
  LIVE_SHIPMENTS,
  MAX_ORDER_TOTAL,
  MESSENGER_REF,
  MAX_QUANTITY,
  OPEN_SHIPMENTS,
  canMoveOrder,
  deliveryCharge,
  isBlocked,
  needsCode,
  normalizeBdPhone,
  scoreOrder,
  successRate,
  type BulkMoveInput,
  type BulkResult,
  type EditOrderInput,
  type ListOrdersInput,
  type ManualOrderInput,
  type MoveOrderInput,
  type OrderRules,
  type StorefrontOrderInput,
  type TrackOrderInput,
} from '@sellora/shared';
import { HumanCheck, checksBuyers } from '../auth/human';
import { DiscountsService } from '../discounts/discounts.service';
import { HistoryService } from '../checks/history.service';
import { IncompleteService } from '../checks/incomplete.service';
import { CodesService } from '../codes/codes.service';
import { OPEN, isOpen } from '../common/open';
import { lockShop } from '../common/lock';
import { OTP_TTL_MINUTES } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { PlansService, planError } from '../plans/plans.service';
import { imageView } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';

const PAGE_SIZE = 25;
const DAY = 24 * 60 * 60_000;
/** Bangladesh is UTC+6 all year. */
const DHAKA_OFFSET = 6 * 60 * 60_000;

type Placement = {
  source: OrderSource;
  actor?: User;
  /** How the storefront form was filled in. */
  form?: { bot: boolean; unchecked: boolean; elapsedMs: number | null };
  /** Code of the post or campaign the buyer came from. */
  ref?: string;
  /** The code the buyer typed for money off. */
  promo?: string;
  /** The buyer wants offers on WhatsApp. */
  offers?: boolean;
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
    private readonly jobs: JobsService,
    private readonly plans: PlansService,
    private readonly human: HumanCheck,
    private readonly discounts: DiscountsService,
  ) {}

  async placeFromStorefront(subdomain: string, { code, extra, elapsedMs, ref, offers, promo, human: answer, ...input }: StorefrontOrderInput, ip?: string) {
    const shop = await this.prisma.shop.findUnique({
      where: { subdomain: subdomain.toLowerCase() },
      include: { blocklist: true, subscription: { select: { status: true } } },
    });
    if (!shop || !isOpen(shop)) {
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

    const unchecked = checksBuyers(shop) && !(await this.human.passes(answer, ip));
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
          source: ref === MESSENGER_REF ? 'messenger' : 'storefront',
          form: { bot: extra !== '', unchecked, elapsedMs },
          code: { rules, id: codeId },
          ref,
          offers,
          promo,
        }),
      );
    } catch (e) {
      if (!(e instanceof CodeNeeded)) throw e;
      await this.codes.send(target, { text: (c) => `${c} is your code to confirm your order at ${shop.name}. It expires in ${OTP_TTL_MINUTES} minutes.` });
      throw new ConflictException({ error: 'verify_phone', message: 'We sent a code to your phone to confirm this order.' });
    }
  }

  /**
   * Creates an order. Prices and the delivery charge always come from the database,
   * never from the buyer's form, and stock is taken in the same transaction.
   */
  async place(shopId: string, input: ManualOrderInput, { source, actor, form, code, ref, offers, promo }: Placement) {
    const order = await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);

      const repeat = await tx.order.findUnique({
        where: { shopId_idempotencyKey: { shopId, idempotencyKey: input.idempotencyKey } },
      });
      if (repeat) return repeat;
      if (!(await this.plans.hasOrderRoom(shopId, source !== 'manual', tx))) {
        if (source === 'manual') throw planError('You reached the orders your plan includes this month. Move to a larger plan to add more.');
        throw new ForbiddenException({ error: 'refused', message: "The shop can't take this order online. Please call the shop." });
      }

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
          unitCost: product.cost,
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
      // Ticking it again after a stop means they want offers again. Not ticking it changes nothing.
      if (offers) await tx.customer.update({ where: { id: customer.id }, data: { offersAt: new Date(), offersStoppedAt: null }       });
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
        unchecked: form?.unchecked ?? false,
        elapsedMs: form?.elapsedMs ?? null,
        sameProductToday: sameProduct > 0,
        ordersToday: ordersToday + 1,
        here: ended,
        everywhere,
        phoneVerified: !!code?.id,
      });

      const shop = await tx.shop.update({ where: { id: shopId }, data: { lastOrderNumber: { increment: 1 } } });
      const charge = input.deliveryCharge ?? deliveryCharge(shop, input.district, subtotal);
      const off = promo?.trim()
        ? await this.discounts.take(tx, shopId, promo, { subtotal, deliveryCharge: charge, phone: input.phone })
        : { discount: input.discount ?? 0 };
      if (off.discount > subtotal + charge) throw tooMuchOff();
      const total = subtotal + charge - off.discount;
      if (code?.id) {
        if (!(await this.codes.consume(tx, code.id))) throw wrongCode();
      } else if (code && needsCode(code.rules, risk.level, total)) throw new CodeNeeded();
      await tx.incompleteOrder.deleteMany({ where: { shopId, phone: input.phone } });
      const post = ref ? await tx.post.findFirst({ where: { shopId, code: ref }, select: { id: true } }) : null;
      const campaign = ref && !post ? await tx.campaign.findFirst({ where: { shopId, code: ref }, select: { id: true } }) : null;
      return tx.order.create({
        data: {
          shopId,
          number: shop.lastOrderNumber,
          customerId: customer.id,
          source,
          postId: post?.id ?? null,
          campaignId: campaign?.id ?? null,
          name: input.name,
          phone: input.phone,
          address: input.address,
          area: input.area,
          district: input.district,
          note: input.note,
          subtotal,
          deliveryCharge: charge,
          ...off,
          total,
          riskLevel: risk.level,
          riskFlags: risk.reasons,
          phoneVerified: !!code?.id,
          idempotencyKey: input.idempotencyKey,
          items: { create: items },
          events: { create: { shopId, status: 'new', actorId: actor?.id } },
        },
      });
    });
    await this.changed();
    return order;
  }

  /** Messages to buyers go out from a job that reads the new order events. */
  private changed() {
    return this.jobs.add('orders.changed', {});
  }

  /** What a buyer sees of their own order. No name or address: the number and the phone could have been read off a parcel. */
  async track(subdomain: string, { number, phone }: TrackOrderInput) {
    const order = await this.prisma.order.findFirst({
      where: { number, phone, shop: { subdomain: subdomain.toLowerCase(), ...OPEN } },
      include: {
        items: { include: { product: { select: { slug: true, status: true } } } },
        events: { orderBy: { createdAt: 'asc' } },
        shipments: SHIPMENTS,
        reviews: { select: { productId: true, rating: true, text: true } },
      },
    });
    if (!order) throw orderNotFound();
    const photos = await this.photos(order.shopId, order.items.map((i) => i.productId));
    const parcel = liveShipment(order.shipments);
    return {
      number: order.number,
      status: order.status,
      createdAt: order.createdAt,
      district: order.district,
      subtotal: order.subtotal,
      deliveryCharge: order.deliveryCharge,
      discount: order.discount,
      advancePaid: order.advancePaid,
      total: order.total,
      events: order.events.map((e) => ({ status: e.status, createdAt: e.createdAt })),
      parcel: parcel && { courier: parcel.courier, trackingCode: parcel.trackingCode, trackingUrl: parcel.trackingUrl },
      items: order.items.map((i) => ({
        productId: i.productId,
        slug: i.product?.status === 'active' ? i.product.slug : null,
        name: i.name,
        variantName: i.variantName,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        photo: (i.productId && photos.get(i.productId)) || null,
        review: order.reviews.find((r) => r.productId === i.productId) ?? null,
      })),
    };
  }

  async list(shopId: string, { status, search, page, check, failed }: ListOrdersInput) {
    const match: Prisma.OrderWhereInput = { shopId, ...searchFilter(search) };
    const toCheck: Prisma.OrderWhereInput = { ...match, ...TO_CHECK };
    const where: Prisma.OrderWhereInput = check ? toCheck : failed ? { ...match, ...NOT_BOOKED } : status ? { ...match, status } : match;
    const [orders, total, groups, checks, notBooked] = await Promise.all([
      this.prisma.order.findMany({
        where,
        include: { items: true, shipments: SHIPMENTS },
        orderBy: { number: 'desc' },
        take: PAGE_SIZE,
        skip: (page - 1) * PAGE_SIZE,
      }),
      this.prisma.order.count({ where }),
      this.prisma.order.groupBy({ by: ['status'], where: match, _count: true }),
      this.prisma.order.count({ where: toCheck }),
      this.prisma.order.count({ where: { ...match, ...NOT_BOOKED } }),
    ]);
    const photos = await this.photos(shopId, orders.flatMap((o) => o.items.map((i) => i.productId)));
    return {
      orders: orders.map((o) => ({
        id: o.id,
        photo: photoOf(photos, o.items),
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
        shipment: shipmentView(o.shipments[0]),
        summary: o.items.map((i) => ({ name: i.name, variantName: i.variantName, quantity: i.quantity })),
      })),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
      counts: Object.fromEntries(groups.map((g) => [g.status, g._count])),
      toCheck: checks,
      notBooked,
    };
  }

  async get(shopId: string, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, shopId },
      include: { items: true, events: { orderBy: { createdAt: 'asc' } }, shipments: SHIPMENTS, post: { select: { id: true, product: { select: { name: true } } } } },
    });
    if (!order) throw orderNotFound();
    const history = await this.prisma.order.groupBy({
      by: ['status'],
      where: { shopId, customerId: order.customerId, id: { not: id } },
      _count: true,
    });
    const count = (s: string) => history.find((h) => h.status === s)?._count ?? 0;
    const everywhere = await this.history.find(this.prisma, order.phone);
    const photos = await this.photos(shopId, order.items.map((i) => i.productId));
    const { idempotencyKey: _key, shopId: _shop, items, events, shipments, post, postId: _post, ...rest } = order;
    return {
      ...rest,
      /** The post whose link brought the buyer. */
      post: post && { id: post.id, name: post.product?.name ?? null },
      items: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        name: i.name,
        variantName: i.variantName,
        unitPrice: i.unitPrice,
        quantity: i.quantity,
        photo: (i.productId && photos.get(i.productId)) || null,
      })),
      photo: photoOf(photos, items),
      shipments: shipments.map((x) => shipmentView(x)),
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
      const order = await tx.order.findFirst({ where: { id, shopId }, include: { items: true, shipments: true } });
      if (!order) throw orderNotFound();
      if (!canMoveOrder(order.status, to)) {
        throw new ConflictException({
          error: 'invalid_move',
          message: `This order is ${order.status}, so it can't be marked ${to}. Reload to see the latest status.`,
        });
      }
      if (to === 'cancelled' && order.shipments.some((s) => (OPEN_SHIPMENTS as readonly string[]).includes(s.status))) {
        throw new ConflictException({ error: 'booked', message: 'Cancel the courier booking first, so no one picks up the parcel.' });
      }
      await this.step(tx, order, to, user.id, note);
    });
    await this.changed();
    return this.get(shopId, id);
  }

  /** What the courier reports. Fills in the steps in between; a finished order stays as the seller left it. */
  async advance(shopId: string, id: string, target: OrderStatus): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      let order = await tx.order.findFirst({ where: { id, shopId }, include: { items: true } });
      const path: OrderStatus[] = ['confirmed', 'packed', 'shipped', target];
      while (order && order.status !== target) {
        const next = canMoveOrder(order.status, target) ? target : path[path.indexOf(order.status) + 1];
        if (!next || !canMoveOrder(order.status, next)) return;
        await this.step(tx, order, next, null, '');
        order = { ...order, status: next };
      }
    });
    await this.changed();
  }

  /** The buyer pressed a button on WhatsApp. Null when the order isn't theirs. */
  async answered(shopId: string, id: string, phone: string, to: 'confirmed' | 'cancelled'): Promise<{ number: number; outcome: 'confirmed' | 'cancelled' | 'late' } | null> {
    return this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const order = await tx.order.findFirst({ where: { id, shopId, phone }, include: { items: true } });
      if (!order) return null;
      if (order.status === to) return { number: order.number, outcome: to };
      if (order.status !== 'new') return { number: order.number, outcome: 'late' };
      await this.step(tx, order, to, null, to === 'confirmed' ? 'The buyer confirmed on WhatsApp.' : 'The buyer cancelled on WhatsApp.');
      // They answered from this number, so it is theirs. They were told already, so no second message.
      await tx.order.update({ where: { id }, data: { phoneVerified: true } });
      await tx.orderEvent.updateMany({ where: { orderId: id, handledAt: null }, data: { handledAt: new Date() } });
      return { number: order.number, outcome: to };
    });
  }

  private async step(tx: Prisma.TransactionClient, order: Order & { items: OrderItem[] }, to: OrderStatus, actorId: string | null, note: string) {
    const { id, shopId } = order;
    await tx.order.update({ where: { id }, data: { status: to, events: { create: { shopId, status: to, note, actorId } } } });
    await this.history.record(tx, order, to);
    if (to !== 'cancelled' && to !== 'returned') return;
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

  /** Corrects the buyer's details or the amounts, until the parcel is booked. */
  async edit(shopId: string, user: User, id: string, input: EditOrderInput) {
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const order = await tx.order.findFirst({ where: { id, shopId }, include: { shipments: true } });
      if (!order) throw orderNotFound();
      if (!['new', 'confirmed', 'packed'].includes(order.status) || order.shipments.some((s) => (LIVE_SHIPMENTS as readonly string[]).includes(s.status))) {
        throw new ConflictException({ error: 'too_late', message: "This order is booked or finished, so it can't be changed." });
      }
      const before = order.subtotal + (input.deliveryCharge ?? order.deliveryCharge);
      const total = before - (input.discount ?? order.discount);
      if (total < 0) throw tooMuchOff();
      if ((input.advancePaid ?? order.advancePaid) > total) {
        throw new BadRequestException({ error: 'invalid_input', fields: [{ field: 'advancePaid', message: 'This is more than the order total.' }] });
      }
      let { customerId } = order;
      if (input.phone && input.phone !== order.phone) {
        const customer = await tx.customer.upsert({
          where: { shopId_phone: { shopId, phone: input.phone } },
          create: { shopId, phone: input.phone, name: input.name ?? order.name },
          update: {},
        });
        customerId = customer.id;
        // The other number has no orders left: it was a typo.
        if (!(await tx.order.count({ where: { customerId: order.customerId, id: { not: id } } }))) {
          await tx.order.update({ where: { id }, data: { customerId } });
          await tx.customer.delete({ where: { id: order.customerId } });
        }
      }
      await tx.order.update({
        where: { id },
        data: { ...input, customerId, total, ...(input.phone && input.phone !== order.phone ? { phoneVerified: false } : {}) },
      });
      await tx.auditLog.create({
        data: { shopId, actorId: user.id, action: 'order.edited', entity: 'order', entityId: id, data: { fields: Object.keys(input) } },
      });
    });
    return this.get(shopId, id);
  }

  /** Does the same thing to many orders. One that can't doesn't stop the others. */
  async each(shopId: string, ids: string[], run: (order: { id: string; number: number }) => Promise<unknown>): Promise<BulkResult> {
    const found = await this.prisma.order.findMany({ where: { shopId, id: { in: ids } }, select: { id: true, number: true }, orderBy: { number: 'asc' } });
    const result: BulkResult = {
      done: 0,
      problems: ids.filter((id) => !found.some((o) => o.id === id)).map((id) => ({ id, number: null, message: 'Order not found.' })),
    };
    for (const order of found) {
      try {
        await run(order);
        result.done++;
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        const { message } = e.getResponse() as { message?: string };
        result.problems.push({ ...order, message: message ?? e.message });
      }
    }
    return result;
  }

  moveMany(shopId: string, user: User, { ids, status }: BulkMoveInput): Promise<BulkResult> {
    return this.each(shopId, ids, ({ id }) => this.move(shopId, user, id, { status, note: '' }));
  }

  /** Everything an invoice or packing slip shows. */
  async forPrinting(shopId: string, ids: string[]) {
    const [shop, orders] = await Promise.all([
      this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } }),
      this.prisma.order.findMany({ where: { shopId, id: { in: ids } }, include: { items: true, shipments: SHIPMENTS }, orderBy: { number: 'asc' } }),
    ]);
    return {
      shop: { name: shop.name, phone: shop.contactPhone },
      orders: orders.map((o) => ({
        id: o.id,
        number: o.number,
        createdAt: o.createdAt,
        name: o.name,
        phone: o.phone,
        address: o.address,
        area: o.area,
        district: o.district,
        note: o.note,
        subtotal: o.subtotal,
        deliveryCharge: o.deliveryCharge,
        discount: o.discount,
        total: o.total,
        advancePaid: o.advancePaid,
        items: o.items.map((i) => ({ name: i.name, variantName: i.variantName, unitPrice: i.unitPrice, quantity: i.quantity })),
        shipment: liveShipment(o.shipments),
      })),
    };
  }

  /** Numbers for the console home page. "Today" is the day in Dhaka. */
  async overview(shopId: string) {
    const now = Date.now() + DHAKA_OFFSET;
    const today = new Date(now - (now % DAY) - DHAKA_OFFSET);
    const first = new Date(today.getTime() - (OVERVIEW_DAYS - 1) * DAY);
    const before = new Date(first.getTime() - OVERVIEW_DAYS * DAY);
    const month = new Date(today.getTime() - 30 * DAY);
    const [newOrders, todayTotals, toShip, activeProducts, toCheck, incomplete, notBooked, perDay, recent, orders, couriers, pages, designs, earlier, best, ended, low, reviews] = await Promise.all([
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
      this.prisma.order.count({ where: { shopId, ...NOT_BOOKED } }),
      this.prisma.$queryRaw<{ day: string; orders: number; sales: number }[]>`
        SELECT ("createdAt" + interval '6 hours')::date::text AS day, count(*)::int AS orders, sum(total)::float8 AS sales
        FROM orders WHERE "shopId" = ${shopId} AND "createdAt" >= ${first} AND status <> 'cancelled' GROUP BY 1`,
      this.prisma.order.findMany({
        where: { shopId },
        select: { id: true, number: true, status: true, name: true, total: true, riskLevel: true, createdAt: true, items: { select: { name: true, quantity: true, productId: true } } },
        orderBy: { number: 'desc' },
        take: 9,
      }),
      this.prisma.order.count({ where: { shopId } }),
      this.prisma.courierAccount.count({ where: { shopId } }),
      this.prisma.channel.count({ where: { shopId, kind: 'facebook' } }),
      this.prisma.page.count({ where: { shopId, publishedVersionId: { not: null } } }),
      this.prisma.order.aggregate({ where: { shopId, createdAt: { gte: before, lt: first }, status: { not: 'cancelled' } }, _sum: { total: true } }),
      this.prisma.$queryRaw<{ id: string; name: string; sold: number; sales: number }[]>`
        SELECT p.id, p.name, sum(i.quantity)::int AS sold, sum(i.quantity::bigint * i."unitPrice")::float8 AS sales
        FROM order_items i JOIN orders o ON o.id = i."orderId" JOIN products p ON p.id = i."productId"
        WHERE o."shopId" = ${shopId} AND o.status <> 'cancelled' AND o."createdAt" >= ${month} AND p.status = 'active'
        GROUP BY p.id ORDER BY sold DESC, sales DESC, p.id LIMIT 5`,
      this.prisma.order.groupBy({ by: ['status'], where: { shopId, createdAt: { gte: month }, status: { in: ['delivered', 'returned'] } }, _count: true }),
      // A product with options runs low when one of them does.
      this.prisma.$queryRaw<{ id: string; name: string; option: string | null; stock: number }[]>`
        SELECT * FROM (
          SELECT DISTINCT ON (p.id) p.id, p.name, v.name AS option, coalesce(v.stock, p.stock) AS stock
          FROM products p LEFT JOIN product_variants v ON v."productId" = p.id
          WHERE p."shopId" = ${shopId} AND p.status = 'active'
            AND (CASE WHEN v.id IS NULL THEN p.stock ELSE v.stock END) <= ${LOW_STOCK}
          ORDER BY p.id, coalesce(v.stock, p.stock)
        ) x ORDER BY stock, name LIMIT 5`,
      this.prisma.review.count({ where: { shopId, status: 'waiting' } }),
    ]);
    const photos = await this.photos(shopId, [...best.map((b) => b.id), ...low.map((l) => l.id), ...recent.flatMap((o) => o.items.map((i) => i.productId))]);
    const count = (status: string) => ended.find((g) => g.status === status)?._count ?? 0;
    const days = Array.from({ length: OVERVIEW_DAYS }, (_, i) => {
      const day = new Date(first.getTime() + i * DAY + DHAKA_OFFSET).toISOString().slice(0, 10);
      const found = perDay.find((d) => d.day === day);
      return { day, orders: found?.orders ?? 0, sales: found?.sales ?? 0 };
    });
    return {
      days,
      /** The same number of days before these, to compare with. */
      salesBefore: earlier._sum.total ?? 0,
      recent: recent.map((o) => ({ ...o, items: o.items.map(({ name, quantity }) => ({ name, quantity })), photo: photoOf(photos, o.items) })),
      best: best.map((b) => ({ ...b, photo: photos.get(b.id) ?? null })),
      low: low.map((l) => ({ ...l, photo: photos.get(l.id) ?? null })),
      /** How the parcels of the last 30 days ended. */
      ended: { delivered: count('delivered'), returned: count('returned') },
      /** The first steps of a new shop. */
      done: { product: activeProducts > 0, design: designs > 0, facebook: pages > 0, courier: couriers > 0, order: orders > 0 },
      newOrders,
      toShip,
      ordersToday: todayTotals._count,
      salesToday: todayTotals._sum.total ?? 0,
      activeProducts,
      toCheck,
      incomplete,
      notBooked,
      reviews,
    };
  }

  /** The first photo of each of these products, small. */
  private async photos(shopId: string, ids: (string | null)[]) {
    const wanted = [...new Set(ids.filter((id): id is string => !!id))];
    if (!wanted.length) return new Map<string, string>();
    const images = await this.prisma.media.findMany({ where: { shopId, productId: { in: wanted } }, orderBy: [{ position: 'asc' }, { createdAt: 'asc' }], distinct: ['productId'] });
    return new Map(images.map((m) => [m.productId!, imageView(m).thumbUrl]));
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

/** At this many pieces or fewer, a product is on the home screen's list. */
const LOW_STOCK = 3;

const photoOf = (photos: Map<string, string>, items: { productId: string | null }[]) => items.map((i) => i.productId && photos.get(i.productId)).find(Boolean) || null;

/** How far back the home screen's chart goes. */
const OVERVIEW_DAYS = 14;

/** The courier refused, or didn't answer, and no other booking worked. */
const NOT_BOOKED = {
  status: { in: ['confirmed', 'packed'] },
  shipments: { some: { status: 'failed' }, none: { status: { in: [...LIVE_SHIPMENTS] } } },
} satisfies Prisma.OrderWhereInput;

/** New orders worth a call before they are confirmed. */
const TO_CHECK = { status: 'new', riskLevel: { in: ['medium', 'high'] } } satisfies Prisma.OrderWhereInput;

/** Newest first. */
const SHIPMENTS = { orderBy: { createdAt: 'desc' } } satisfies Prisma.Order$shipmentsArgs;

function shipmentView(s: Shipment | undefined) {
  return s
    ? {
        id: s.id,
        provider: s.provider,
        courier: s.courierName ?? COURIER_NAMES[s.provider],
        status: s.status,
        trackingCode: s.trackingCode,
        trackingUrl: s.trackingUrl,
        cod: s.cod,
        charge: s.charge,
        courierStatus: s.courierStatus,
        problem: s.problem,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      }
    : null;
}

function liveShipment(shipments: Shipment[]) {
  return shipmentView(shipments.find((s) => (LIVE_SHIPMENTS as readonly string[]).includes(s.status)));
}

/** What the buyer sees after ordering. */
function receipt(order: Order) {
  return {
    number: order.number,
    subtotal: order.subtotal,
    deliveryCharge: order.deliveryCharge,
    discount: order.discount,
    total: order.total,
  };
}

function tooMuchOff() {
  return new BadRequestException({ error: 'invalid_input', fields: [{ field: 'discount', message: 'This is more than the order total.' }] });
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
