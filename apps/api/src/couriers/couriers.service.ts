import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import type { CourierAccount, Order, OrderItem, Prisma, Shipment, User } from '@sellora/db';
import {
  CONNECTABLE,
  COURIER_FIELDS,
  COURIER_NAMES,
  LIVE_SHIPMENTS,
  OPEN_SHIPMENTS,
  ORDER_FOR_SHIPMENT,
  cashToCollect,
  districtName,
  type BookInput,
  type BulkBookInput,
  type BulkResult,
  type ConnectCourierInput,
  type ConnectableCourier,
  type CourierSettingsInput,
  type ManualShipmentInput,
  type ShipmentStatus,
} from '@sellora/shared';
import { randomToken } from '../common/crypto';
import { lockShop } from '../common/lock';
import { OutsideError } from '../common/outside';
import { decryptJson, encryptJson } from '../common/vault';
import { config } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { OrdersService } from '../orders/orders.service';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { makeAdapters, type Credentials, type Store } from './adapters';

const MINUTE = 60_000;
const CHECK_EVERY = 30 * MINUTE;
/** A booking that hangs longer than this lost its worker. */
const STUCK_AFTER = 10 * MINUTE;

type SendJob = { shipmentId: string };

@Injectable()
export class CouriersService {
  private readonly logger = new Logger('Couriers');
  readonly adapters = makeAdapters();

  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly orders: OrdersService,
    private readonly jobs: JobsService,
  ) {
    jobs.handle<SendJob>('courier.send', ({ shipmentId }) => this.send(shipmentId));
    jobs.handle<SendJob>('courier.check', ({ shipmentId }) => this.check(shipmentId));
    jobs.every('courier.sweep', 5 * MINUTE, () => this.sweep());
  }

  // Accounts

  available(): ConnectableCourier[] {
    return CONNECTABLE.filter((p) => p !== 'mock' || config().NODE_ENV !== 'production');
  }

  async accounts(shopId: string) {
    const accounts = await this.prisma.courierAccount.findMany({ where: { shopId }, orderBy: { createdAt: 'asc' } });
    return {
      available: this.available(),
      accounts: accounts.map((a) => ({
        provider: a.provider,
        isDefault: a.isDefault,
        stores: a.stores as Store[],
        storeId: a.storeId,
        needsArea: !!this.adapters[a.provider as ConnectableCourier].getAreas,
        problem: a.problem,
        connectedAt: a.createdAt,
      })),
    };
  }

  /** Checks the credentials with the courier before saving them. Connecting again replaces them. */
  async connect(shopId: string, user: User, { provider, credentials }: ConnectCourierInput) {
    if (!this.available().includes(provider)) throw new BadRequestException({ error: 'unknown_courier', message: 'Choose a courier.' });
    const values: Credentials = {};
    for (const { key, label } of COURIER_FIELDS[provider].fields) {
      const value = credentials[key];
      if (!value) throw new BadRequestException({ error: 'invalid_input', fields: [{ field: `credentials.${key}`, message: `Enter the ${label}.` }] });
      values[key] = value;
    }
    let stores: Store[];
    try {
      stores = await this.adapters[provider].connect(values);
    } catch (e) {
      throw this.explain(e, provider);
    }
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const existing = await tx.courierAccount.findMany({ where: { shopId } });
      const current = existing.find((a) => a.provider === provider);
      if (!current) await this.plans.requireRoom(shopId, 'couriers', existing.length + 1, tx);
      const storeId = stores.find((s) => s.id === current?.storeId)?.id ?? stores[0]?.id ?? null;
      const data = { credentials: encryptJson(values, shopId), stores, storeId, problem: null };
      if (current) await tx.courierAccount.update({ where: { id: current.id }, data });
      else await tx.courierAccount.create({ data: { ...data, shopId, provider, webhookKey: randomToken(), isDefault: !existing.length } });
      await tx.auditLog.create({ data: { shopId, actorId: user.id, action: 'courier.connected', entity: 'courier', entityId: provider } });
    });
    return this.accounts(shopId);
  }

  async update(shopId: string, provider: ConnectableCourier, input: CourierSettingsInput) {
    const account = await this.account(shopId, provider);
    if (input.storeId && !(account.stores as Store[]).some((s) => s.id === input.storeId)) {
      throw new BadRequestException({ error: 'unknown_store', message: 'Choose a store from the list.' });
    }
    await this.prisma.$transaction([
      ...(input.isDefault ? [this.prisma.courierAccount.updateMany({ where: { shopId }, data: { isDefault: false } })] : []),
      this.prisma.courierAccount.update({ where: { id: account.id }, data: input }),
    ]);
    return this.accounts(shopId);
  }

  async disconnect(shopId: string, user: User, provider: ConnectableCourier) {
    const account = await this.account(shopId, provider);
    await this.prisma.$transaction([
      // Their status can't be followed any more; the seller finishes these orders by hand.
      this.prisma.shipment.updateMany({ where: { accountId: account.id }, data: { nextCheckAt: null } }),
      this.prisma.courierAccount.delete({ where: { id: account.id } }),
      this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'courier.disconnected', entity: 'courier', entityId: provider } }),
    ]);
    return this.accounts(shopId);
  }

  /** The address and secret a seller gives the courier, so updates arrive at once. Optional: we also ask every 30 minutes. */
  async webhook(shopId: string, provider: ConnectableCourier) {
    const { webhookKey } = await this.account(shopId, provider);
    return { url: `${config().API_PUBLIC_URL}/v1/webhooks/couriers/${webhookKey}`, secret: webhookKey };
  }

  async areas(shopId: string, provider: ConnectableCourier, district: string) {
    const account = await this.account(shopId, provider);
    try {
      return (await this.adapters[provider].getAreas?.(this.credentials(account), districtName(district).replace(' City', ''))) ?? [];
    } catch (e) {
      throw this.explain(e, provider);
    }
  }

  // Booking

  /** Books one order and waits for the courier's answer. */
  async book(shopId: string, user: User, orderId: string, input: BookInput) {
    const account = await this.account(shopId, input.provider);
    const shipment = await this.reserve(shopId, user, orderId, account, input);
    await this.send(shipment.id);
    return this.orders.get(shopId, orderId);
  }

  /** Books many orders in the background. The order list shows how each one goes. */
  async bookMany(shopId: string, user: User, { ids, provider, weight }: BulkBookInput): Promise<BulkResult> {
    const account = await this.account(shopId, provider);
    return this.orders.each(shopId, ids, async (order) => {
      const shipment = await this.reserve(shopId, user, order.id, account, { weight, note: '' });
      await this.jobs.add('courier.send', { shipmentId: shipment.id });
    });
  }

  /** A parcel booked somewhere else: the seller types what they know and marks the steps by hand. */
  async addManual(shopId: string, user: User, orderId: string, input: ManualShipmentInput) {
    await this.prisma.$transaction(async (tx) => {
      const order = await this.bookable(tx, shopId, orderId);
      await tx.shipment.create({
        data: {
          shopId,
          orderId,
          provider: 'manual',
          status: 'booked',
          courierName: input.courierName,
          trackingCode: input.trackingCode || null,
          trackingUrl: input.trackingUrl || null,
          cod: cashToCollect(order),
          weight: 0,
          bookedById: user.id,
        },
      });
    });
    return this.orders.get(shopId, orderId);
  }

  /** Takes a booking back. Not every courier's API can, so the answer says when the seller must do it there too. */
  async cancel(shopId: string, orderId: string, shipmentId: string) {
    const shipment = await this.prisma.shipment.findFirst({ where: { id: shipmentId, orderId, shopId }, include: { account: true } });
    if (!shipment) throw new NotFoundException({ error: 'shipment_not_found', message: 'This booking no longer exists.' });
    if (shipment.status !== 'booked' && shipment.status !== 'held') {
      throw new ConflictException({ error: 'too_late', message: 'This parcel is already on its way, or the booking is finished.' });
    }
    const { account, consignmentId } = shipment;
    const adapter = account && this.adapters[account.provider as ConnectableCourier];
    if (account && adapter?.cancel && consignmentId) {
      try {
        await adapter.cancel(this.credentials(account), consignmentId);
      } catch (e) {
        throw this.explain(e, account.provider as ConnectableCourier);
      }
    }
    await this.prisma.shipment.update({
      where: { id: shipmentId },
      data: { status: 'cancelled', nextCheckAt: null, problem: account && !adapter?.cancel ? `Also cancel it in your ${COURIER_NAMES[shipment.provider]} panel.` : null },
    });
    return this.orders.get(shopId, orderId);
  }

  async refresh(shopId: string, orderId: string) {
    const open = await this.prisma.shipment.findMany({ where: { shopId, orderId, status: { in: ['booked', 'in_transit', 'held'] }, accountId: { not: null } } });
    for (const s of open) await this.check(s.id, true);
    return this.orders.get(shopId, orderId);
  }

  /** Saves the booking before the courier hears about it, so a crash can never lead to two parcels. */
  private reserve(shopId: string, user: User, orderId: string, account: CourierAccount, input: Pick<BookInput, 'weight' | 'note' | 'areaId'>) {
    return this.prisma.$transaction(async (tx) => {
      const order = await this.bookable(tx, shopId, orderId);
      return tx.shipment.create({
        data: {
          shopId,
          orderId,
          provider: account.provider,
          accountId: account.id,
          status: 'queued',
          cod: cashToCollect(order),
          weight: input.weight,
          areaId: input.areaId,
          note: input.note || order.note.slice(0, 200),
          bookedById: user.id,
        },
      });
    });
  }

  private async bookable(tx: Prisma.TransactionClient, shopId: string, orderId: string): Promise<Order> {
    await lockShop(tx, shopId);
    const order = await tx.order.findFirst({ where: { id: orderId, shopId } });
    if (!order) throw new NotFoundException({ error: 'order_not_found', message: 'Order not found.' });
    if (order.status !== 'confirmed' && order.status !== 'packed') {
      const message = order.status === 'new' ? 'Confirm the order first, then book the courier.' : `This order is ${order.status}, so it can't be booked.`;
      throw new ConflictException({ error: 'not_bookable', message });
    }
    if (await tx.shipment.count({ where: { orderId, status: { in: [...LIVE_SHIPMENTS] } } })) {
      throw new ConflictException({ error: 'already_booked', message: 'This order is already booked.' });
    }
    return order;
  }

  /** Hands a saved booking to the courier, once. */
  async send(shipmentId: string): Promise<void> {
    // Only one worker gets past this line, even if the job runs twice.
    const { count } = await this.prisma.shipment.updateMany({ where: { id: shipmentId, status: 'queued' }, data: { status: 'sending' } });
    if (!count) return;
    const shipment = await this.prisma.shipment.findUniqueOrThrow({
      where: { id: shipmentId },
      include: { account: true, order: { include: { items: true, shipments: { select: { id: true } } } }, shop: true },
    });
    const { account, order, shop } = shipment;
    if (!account) return this.failed(shipmentId, 'This courier is no longer connected.');
    const provider = account.provider as ConnectableCourier;
    try {
      const tries = order.shipments.length;
      const booked = await this.adapters[provider].createShipment(this.credentials(account), {
        reference: `${shop.subdomain}-${order.number}${tries > 1 ? `-${tries}` : ''}`,
        name: order.name,
        phone: order.phone,
        address: order.address,
        area: order.area,
        district: districtName(order.district),
        cod: Math.round(shipment.cod / 100),
        value: Math.round(order.subtotal / 100),
        weight: shipment.weight,
        quantity: order.items.reduce((n, i) => n + i.quantity, 0),
        description: describe(order.items),
        note: shipment.note,
        storeId: account.storeId,
        areaId: shipment.areaId,
      });
      await this.prisma.shipment.update({
        where: { id: shipmentId },
        data: {
          status: 'booked',
          consignmentId: booked.consignmentId,
          trackingCode: booked.trackingCode,
          trackingUrl: booked.trackingUrl,
          charge: booked.charge === null ? null : Math.round(booked.charge * 100),
          nextCheckAt: new Date(Date.now() + CHECK_EVERY),
        },
      });
      await this.markAccount(account, null);
    } catch (e) {
      if (!(e instanceof OutsideError)) {
        this.logger.error(e);
        return this.failed(shipmentId, unsure(provider, order.number));
      }
      if (e.kind === 'auth') await this.markAccount(account, e.message);
      await this.failed(shipmentId, e.kind === 'unsure' ? unsure(provider, order.number) : e.message);
    }
  }

  private failed(id: string, problem: string) {
    return this.prisma.shipment.update({ where: { id }, data: { status: 'failed', problem: problem.slice(0, 300), nextCheckAt: null } }).then(() => undefined);
  }

  // Status

  /** Asks the courier where a parcel is and moves the order along. */
  async check(shipmentId: string, now = false): Promise<void> {
    const shipment = await this.prisma.shipment.findUnique({ where: { id: shipmentId }, include: { account: true } });
    if (!shipment?.account || !shipment.consignmentId || !['booked', 'in_transit', 'held'].includes(shipment.status)) return;
    const { account } = shipment;
    const provider = account.provider as ConnectableCourier;
    try {
      const report = await this.adapters[provider].getStatus(this.credentials(account), shipment.consignmentId);
      await this.apply(shipment, report.status ?? shipment.status, report.raw, report.charge ?? null);
      await this.markAccount(account, null);
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      if (e.kind === 'auth') await this.markAccount(account, e.message);
      await this.prisma.shipment.update({ where: { id: shipmentId }, data: { nextCheckAt: new Date(Date.now() + CHECK_EVERY) } });
      if (now) throw this.explain(e, provider);
    }
  }

  private async apply(shipment: Shipment, status: ShipmentStatus, raw: string, charge: number | null) {
    const open = (OPEN_SHIPMENTS as readonly ShipmentStatus[]).includes(status);
    // Not if someone cancelled it, or a newer answer came in, while we asked.
    const same = { id: shipment.id, status: shipment.status };
    const target = ORDER_FOR_SHIPMENT[status];
    // The order first. If we stop halfway, the next check does both again; the other way round the order would stay behind.
    if (target && (await this.prisma.shipment.count({ where: same }))) await this.orders.advance(shipment.shopId, shipment.orderId, target);
    await this.prisma.shipment.updateMany({
      where: same,
      data: {
        status,
        courierStatus: raw.slice(0, 80),
        ...(charge !== null ? { charge: Math.round(charge * 100) } : {}),
        nextCheckAt: open ? new Date(Date.now() + CHECK_EVERY) : null,
      },
    });
  }

  /** Finds bookings whose job was lost and parcels due for a check. */
  async sweep(): Promise<void> {
    const old = new Date(Date.now() - STUCK_AFTER);
    const stuck = await this.prisma.shipment.findMany({ where: { status: 'sending', updatedAt: { lt: old } }, include: { order: true }, take: 200 });
    for (const s of stuck) await this.failed(s.id, unsure(s.provider as ConnectableCourier, s.order.number));
    const queued = await this.prisma.shipment.findMany({ where: { status: 'queued', createdAt: { lt: new Date(Date.now() - 2 * MINUTE) } }, select: { id: true }, take: 500 });
    for (const { id } of queued) await this.jobs.add('courier.send', { shipmentId: id });
    const due = await this.prisma.shipment.findMany({ where: { nextCheckAt: { lte: new Date() } }, select: { id: true }, orderBy: { nextCheckAt: 'asc' }, take: 500 });
    // Pushed back first, so the next sweep doesn't queue them again.
    await this.prisma.shipment.updateMany({ where: { id: { in: due.map((d) => d.id) } }, data: { nextCheckAt: new Date(Date.now() + CHECK_EVERY) } });
    for (const { id } of due) await this.jobs.add('courier.check', { shipmentId: id });
  }

  /**
   * A courier says something changed. We only take the parcel's id from the message and ask the
   * courier ourselves, so a forged message can't mark an order delivered.
   */
  async webhookReceived(webhookKey: string, body: Record<string, unknown>): Promise<{ provider: string }> {
    const account = await this.prisma.courierAccount.findUnique({ where: { webhookKey } });
    if (!account) throw new NotFoundException();
    const ids = [body.consignment_id, body.tracking_number, body.tracking_id].filter((v) => typeof v === 'string' || typeof v === 'number').map(String);
    const shipments = ids.length ? await this.prisma.shipment.findMany({ where: { accountId: account.id, consignmentId: { in: ids } }, select: { id: true } }) : [];
    for (const { id } of shipments) await this.jobs.add('courier.check', { shipmentId: id });
    return { provider: account.provider };
  }

  // Helpers

  private async account(shopId: string, provider: ConnectableCourier): Promise<CourierAccount> {
    const account = await this.prisma.courierAccount.findUnique({ where: { shopId_provider: { shopId, provider } } });
    if (!account) throw new NotFoundException({ error: 'courier_not_connected', message: `Connect ${COURIER_NAMES[provider] ?? 'this courier'} in Settings first.` });
    return account;
  }

  private credentials(account: CourierAccount): Credentials {
    return decryptJson<Credentials>(account.credentials, account.shopId);
  }

  private async markAccount(account: CourierAccount, problem: string | null) {
    if (account.problem !== problem) await this.prisma.courierAccount.updateMany({ where: { id: account.id }, data: { problem: problem?.slice(0, 300) ?? null } });
  }

  private explain(e: unknown, provider: ConnectableCourier) {
    if (!(e instanceof OutsideError)) return e;
    const name = COURIER_NAMES[provider];
    if (e.kind === 'auth') return new BadRequestException({ error: 'courier_auth', message: `${name} did not accept these details. Check them and try again.` });
    if (e.kind === 'unsure') return new ServiceUnavailableException({ error: 'courier_down', message: `${name} isn't answering. Try again in a few minutes.` });
    return new BadRequestException({ error: 'courier_refused', message: `${name}: ${e.message}` });
  }
}

function unsure(provider: ConnectableCourier, number: number) {
  return `${COURIER_NAMES[provider]} didn't answer. Look for order ${number} in your ${COURIER_NAMES[provider]} panel before you book it again.`;
}

function describe(items: OrderItem[]) {
  return items.map((i) => `${i.quantity} x ${i.name}${i.variantName ? ` (${i.variantName})` : ''}`).join(', ');
}
