import { ClosingService } from '../closing/closing.service';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Admin } from '@sellora/db';
import { DAY_MS, PLANS, dhakaMonthStart, type AdminExtendInput, type AdminGiftInput, type AdminPlanInput, type Plan, type SwitchKey } from '@sellora/shared';
import { BillingService, paymentView } from '../billing/billing.service';
import { lockShop } from '../common/lock';
import { shopUrl } from '../config';
import { CreditsService } from '../credits/credits.service';
import { PrismaService } from '../prisma/prisma.service';
import { SwitchesService } from './switches.service';

export const PAGE = 50;
const GIFT_DAYS = 90;
const ago = (days: number) => new Date(Date.now() - days * DAY_MS);
/** Dollars from millionths. */
const usd = (micros: number | null | undefined) => (micros ?? 0) / 1_000_000;

export type ShopFilter = { q?: string; status?: string; plan?: string; page?: number };

/** What the Sellora AI team sees and does. It shows shops and money, never buyers or messages. */
@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BillingService,
    private readonly credits: CreditsService,
    private readonly switches: SwitchesService,
    private readonly closing: ClosingService,
  ) {}

  async overview() {
    const month = dhakaMonthStart();
    const lastMonth = dhakaMonthStart(new Date(month.getTime() - DAY_MS));
    const paidIn = (gte: Date, lt?: Date) => this.prisma.payment.aggregate({ where: { status: 'paid', paidAt: { gte, lt } }, _sum: { amount: true }, _count: true });
    const [plans, newShops, thisMonth, before, orders, ai, reports, review, suspended, failedJobs, failedPosts, failedMessages, off] = await Promise.all([
      this.prisma.subscription.groupBy({ by: ['plan', 'status'], where: { parentId: null }, _count: true }),
      this.prisma.shop.count({ where: { createdAt: { gte: ago(7) } } }),
      paidIn(month),
      paidIn(lastMonth, month),
      this.prisma.order.count({ where: { createdAt: { gte: ago(30) } } }),
      this.prisma.aiCall.aggregate({ where: { createdAt: { gte: month } }, _sum: { costMicros: true } }),
      this.prisma.report.count({ where: { closedAt: null } }),
      this.prisma.payment.count({ where: { status: 'review' } }),
      this.prisma.shop.count({ where: { status: 'suspended' } }),
      this.prisma.aiJob.count({ where: { status: 'failed', createdAt: { gte: ago(1) } } }),
      this.prisma.post.count({ where: { status: 'failed', updatedAt: { gte: ago(1) } } }),
      this.prisma.message.count({ where: { status: 'failed', createdAt: { gte: ago(1) } } }),
      this.switches.list(),
    ]);
    const count = (where: (p: (typeof plans)[number]) => boolean) => plans.filter(where).reduce((n, p) => n + p._count, 0);
    return {
      plans: PLANS.map((plan) => ({ plan, trial: count((p) => p.plan === plan && p.status === 'trial'), active: count((p) => p.plan === plan && p.status === 'active'), grace: count((p) => p.plan === plan && p.status === 'grace'), expired: count((p) => p.plan === plan && p.status === 'expired') })),
      newShops,
      revenue: { month: thisMonth._sum.amount ?? 0, payments: thisMonth._count, lastMonth: before._sum.amount ?? 0 },
      orders,
      aiCost: usd(ai._sum.costMicros),
      todo: { reports, review, suspended },
      failedToday: { ai: failedJobs, posts: failedPosts, messages: failedMessages },
      off: off.filter((s) => s.off),
    };
  }

  /* Shops */

  async shops({ q, status, plan, page = 1 }: ShopFilter) {
    const term = q?.trim();
    const where: Prisma.ShopWhereInput = {
      ...(term
        ? {
            OR: [
              { name: { contains: term, mode: 'insensitive' } },
              { subdomain: { contains: term.toLowerCase() } },
              { host: { contains: term.toLowerCase() } },
              { id: term },
              { members: { some: { role: 'owner', user: { phone: { contains: term.replace(/^\+?88/, '') } } } } },
              { members: { some: { role: 'owner', user: { email: { contains: term, mode: 'insensitive' } } } } },
            ],
          }
        : {}),
      ...(status === 'suspended' ? { status: 'suspended' } : status ? { subscription: { status: status as never } } : {}),
      ...(plan ? { subscription: { plan: plan as Plan, ...(status && status !== 'suspended' ? { status: status as never } : {}) } } : {}),
    };
    const [total, rows] = await Promise.all([
      this.prisma.shop.count({ where }),
      this.prisma.shop.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, include: { subscription: true, members: { where: { role: 'owner' }, include: { user: true } }, _count: { select: { products: true, orders: true } } } }),
    ]);
    return {
      total,
      pages: Math.ceil(total / PAGE),
      shops: rows.map((s) => ({ id: s.id, name: s.name, subdomain: s.subdomain, url: shopUrl(s), owner: s.members[0]?.user.phone ?? s.members[0]?.user.email ?? null, suspended: s.status !== 'active', plan: s.subscription?.plan, status: s.subscription?.status, covered: !!s.subscription?.parentId, periodEnd: s.subscription?.periodEnd, products: s._count.products, orders: s._count.orders, createdAt: s.createdAt })),
    };
  }

  async shop(id: string) {
    const shop = await this.prisma.shop.findUnique({ where: { id }, include: { subscription: true, domain: true, members: { include: { user: true }, orderBy: { createdAt: 'asc' } }, channels: { select: { kind: true, name: true, problem: true } }, _count: { select: { products: true, orders: true, posts: true } } } });
    if (!shop) throw new NotFoundException({ error: 'shop_not_found', message: 'Shop not found.' });
    const sub = shop.subscription!;
    const [orders30, balance, ai, payments, ledger, reports, log, parent, children] = await Promise.all([
      this.prisma.order.count({ where: { shopId: id, createdAt: { gte: ago(30) } } }),
      this.credits.balance(id),
      this.prisma.aiCall.aggregate({ where: { shopId: id, createdAt: { gte: ago(30) } }, _sum: { costMicros: true }, _count: true }),
      this.prisma.payment.findMany({ where: { shopId: id }, orderBy: { createdAt: 'desc' }, take: 30 }),
      this.prisma.creditLedger.findMany({ where: { shopId: id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.report.findMany({ where: { shopId: id }, orderBy: { createdAt: 'desc' }, take: 20 }),
      this.prisma.auditLog.findMany({ where: { shopId: id }, orderBy: { createdAt: 'desc' }, take: 40 }),
      sub.parentId ? this.prisma.shop.findUnique({ where: { id: sub.parentId }, select: { id: true, name: true } }) : null,
      this.prisma.shop.findMany({ where: { subscription: { parentId: id } }, select: { id: true, name: true } }),
    ]);
    const people = await this.names(log.map((l) => l.actorId));
    return {
      id,
      name: shop.name,
      subdomain: shop.subdomain,
      url: shopUrl(shop),
      suspended: shop.status !== 'active',
      deleteAt: shop.deleteAt,
      createdAt: shop.createdAt,
      domain: shop.domain && { host: shop.domain.host, status: shop.domain.status },
      subscription: { plan: sub.plan, status: sub.status, cycle: sub.cycle, periodEnd: sub.periodEnd, nextPlan: sub.nextPlan },
      parent,
      children,
      members: shop.members.map((m) => ({ role: m.role, name: m.user.name, phone: m.user.phone, email: m.user.email })),
      channels: shop.channels,
      counts: { ...shop._count, orders30 },
      credits: balance,
      ai: { cost: usd(ai._sum.costMicros), calls: ai._count },
      payments: payments.map((p) => ({ ...paymentView(p), problem: p.problem })),
      ledger: ledger.map(({ delta, reason, createdAt }) => ({ delta, reason, createdAt })),
      reports,
      log: log.map((l) => ({ id: l.id, action: l.action, who: l.actorId ? (people.get(l.actorId) ?? '') : '', note: noteOf(l.data), createdAt: l.createdAt })),
    };
  }

  async setSuspended(admin: Admin, id: string, suspended: boolean, note: string) {
    const { count } = await this.prisma.shop.updateMany({ where: { id }, data: { status: suspended ? 'suspended' : 'active' } });
    if (!count) throw new NotFoundException({ error: 'shop_not_found', message: 'Shop not found.' });
    await this.log(admin, id, suspended ? 'suspended' : 'reactivated', note);
    return this.shop(id);
  }

  /** For shops nobody has paid for in a long time. The owner gets an SMS and 30 days to come back. */
  async scheduleDeletion(admin: Admin, id: string, note: string) {
    const shop = await this.shop(id);
    if (!shop.suspended && shop.subscription.status !== 'expired') throw new ConflictException({ error: 'in_use', message: 'Only a paused shop or one we closed can be deleted.' });
    await this.closing.schedule(id, admin, { by: 'Sellora AI' });
    await this.log(admin, id, 'deletion_planned', note);
    return this.shop(id);
  }

  async cancelDeletion(admin: Admin, id: string, note: string) {
    await this.closing.reopen(id, admin);
    await this.log(admin, id, 'deletion_cancelled', note);
    return this.shop(id);
  }

  /** Moves the end of the current period, either way. A paused shop opens again when that puts it in the future. */
  async extend(admin: Admin, id: string, { days, note }: AdminExtendInput) {
    await this.change(id, (sub) => {
      const from = days > 0 ? Math.max(sub.periodEnd.getTime(), Date.now()) : sub.periodEnd.getTime();
      const periodEnd = new Date(from + days * DAY_MS);
      const opens = periodEnd > new Date() && (sub.status === 'grace' || sub.status === 'expired');
      return { periodEnd, reminded: '', ...(opens ? { status: sub.paid ? ('active' as const) : ('trial' as const) } : {}) };
    });
    await this.log(admin, id, 'period_changed', note, { days });
    return this.shop(id);
  }

  async setPlan(admin: Admin, id: string, { plan, note }: AdminPlanInput) {
    await this.change(id, () => ({ plan, nextPlan: null }));
    await this.log(admin, id, 'plan_changed', note, { plan });
    return this.shop(id);
  }

  private async change(shopId: string, next: (sub: Prisma.SubscriptionGetPayload<object>) => Prisma.SubscriptionUpdateInput) {
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const sub = await tx.subscription.findUnique({ where: { shopId } });
      if (!sub) throw new NotFoundException({ error: 'shop_not_found', message: 'Shop not found.' });
      if (sub.parentId) throw new ConflictException({ error: 'covered', message: 'Another shop of the owner pays for this one. Change it there.' });
      await tx.subscription.update({ where: { shopId }, data: next(sub) });
      await this.billing.cover(tx, shopId);
    });
  }

  async gift(admin: Admin, id: string, { credits, note }: AdminGiftInput) {
    const shop = await this.shop(id);
    const payer = shop.parent?.id ?? id;
    await this.prisma.$transaction((tx) => this.credits.grant(tx, payer, 'gift', credits, new Date(Date.now() + GIFT_DAYS * DAY_MS)));
    await this.log(admin, id, 'credits_given', note, { credits });
    return this.shop(id);
  }

  /* Payments */

  async payments(status: string | undefined, page = 1) {
    const where: Prisma.PaymentWhereInput = status ? { status: status as never } : { status: { in: ['paid', 'review', 'refunded'] } };
    const [total, rows] = await Promise.all([this.prisma.payment.count({ where }), this.prisma.payment.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, include: { shop: { select: { name: true } } } })]);
    return { total, pages: Math.ceil(total / PAGE), payments: rows.map((p) => ({ ...paymentView(p), problem: p.problem, shopId: p.shopId, shop: p.shop?.name ?? p.shopName ?? 'Deleted shop' })) };
  }

  /** A person looked at the payment and it is good: the shop gets what it paid for. */
  async approve(admin: Admin, id: string, note: string) {
    const payment = await this.payment(id);
    if (payment.status !== 'review') throw new ConflictException({ error: 'not_in_review', message: 'This payment is not waiting for a check.' });
    await this.prisma.$transaction((tx) => this.billing.apply(tx, payment, {}, { id, status: 'review' }, true));
    const after = await this.payment(id);
    if (after.status !== 'paid') throw new ConflictException({ error: 'cannot_apply', message: "The shop's plan is larger or paid too far ahead by now, so this can't be added. Refund it, or change the plan or end date by hand." });
    await this.log(admin, payment.shopId, 'payment_approved', note, { payment: payment.number });
    return { ok: true };
  }

  /** Only writes it down: the money goes back in the SSLCommerz panel, and the plan is changed by hand. */
  async refund(admin: Admin, id: string, note: string) {
    const payment = await this.payment(id);
    const { count } = await this.prisma.payment.updateMany({ where: { id, status: { in: ['paid', 'review'] } }, data: { status: 'refunded', problem: note } });
    if (!count) throw new BadRequestException({ error: 'not_paid', message: 'Only a payment that arrived can be refunded.' });
    await this.log(admin, payment.shopId, 'payment_refunded', note, { payment: payment.number });
    return { ok: true };
  }

  private async payment(id: string) {
    const payment = await this.prisma.payment.findUnique({ where: { id } });
    if (!payment) throw new NotFoundException({ error: 'payment_not_found', message: 'Payment not found.' });
    return payment;
  }

  /* AI cost */

  async ai() {
    const since = ago(30);
    type Row = { key: string; cost: number; calls: number };
    const [days, plans, tasks, shops, jobs] = await Promise.all([
      this.prisma.$queryRaw<Row[]>`SELECT to_char("createdAt" + interval '6 hours', 'YYYY-MM-DD') AS key, sum("costMicros")::float8 AS cost, count(*)::int AS calls FROM ai_calls WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 1`,
      this.prisma.$queryRaw<(Row & { shops: number })[]>`SELECT s.plan::text AS key, sum(c."costMicros")::float8 AS cost, count(*)::int AS calls, count(DISTINCT c."shopId")::int AS shops FROM ai_calls c JOIN subscriptions s ON s."shopId" = c."shopId" WHERE c."createdAt" >= ${since} GROUP BY 1`,
      this.prisma.$queryRaw<Row[]>`SELECT task || ' · ' || model AS key, sum("costMicros")::float8 AS cost, count(*)::int AS calls FROM ai_calls WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 2 DESC LIMIT 20`,
      this.prisma.$queryRaw<(Row & { name: string })[]>`SELECT c."shopId" AS key, s.name, sum(c."costMicros")::float8 AS cost, count(*)::int AS calls FROM ai_calls c JOIN shops s ON s.id = c."shopId" WHERE c."createdAt" >= ${since} GROUP BY 1, 2 ORDER BY 3 DESC LIMIT 20`,
      this.prisma.aiJob.groupBy({ by: ['type', 'status'], where: { createdAt: { gte: since } }, _count: true, _sum: { credits: true } }),
    ]);
    const dollars = <T extends Row>(rows: T[]) => rows.map((r) => ({ ...r, cost: usd(r.cost) }));
    const types = [...new Set(jobs.map((j) => j.type))].map((type) => {
      const mine = jobs.filter((j) => j.type === type);
      return { type, jobs: mine.reduce((n, j) => n + j._count, 0), failed: mine.filter((j) => j.status === 'failed').reduce((n, j) => n + j._count, 0), credits: mine.filter((j) => j.status === 'done').reduce((n, j) => n + (j._sum.credits ?? 0), 0) };
    });
    return { days: dollars(days), plans: dollars(plans), tasks: dollars(tasks), shops: dollars(shops), jobs: types };
  }

  /* Reports, switches, log */

  async reports(open: boolean) {
    const rows = await this.prisma.report.findMany({ where: { closedAt: open ? null : { not: null } }, orderBy: { createdAt: open ? 'asc' : 'desc' }, take: 100, include: { shop: { select: { name: true, subdomain: true, host: true, status: true } } } });
    return rows.map(({ shop, ...r }) => ({ ...r, shop: { name: shop.name, url: shopUrl(shop), suspended: shop.status !== 'active' } }));
  }

  async closeReport(admin: Admin, id: string, note: string) {
    const report = await this.prisma.report.findUnique({ where: { id } });
    if (!report) throw new NotFoundException({ error: 'report_not_found', message: 'Report not found.' });
    await this.prisma.report.updateMany({ where: { id, closedAt: null }, data: { answer: note, closedAt: new Date(), closedById: admin.id } });
    await this.log(admin, report.shopId, 'report_closed', note);
    return { ok: true };
  }

  async setSwitch(admin: Admin, key: SwitchKey, off: boolean, note: string) {
    await this.switches.set(key, off, note);
    await this.log(admin, null, off ? 'switched_off' : 'switched_on', note, { key });
    return this.switches.list();
  }

  async history(page = 1) {
    const where: Prisma.AuditLogWhereInput = { action: { startsWith: 'admin.' } };
    const [total, rows] = await Promise.all([this.prisma.auditLog.count({ where }), this.prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * PAGE, take: PAGE, include: { shop: { select: { id: true, name: true } } } })]);
    const people = await this.names(rows.map((r) => r.actorId));
    return { total, pages: Math.ceil(total / PAGE), log: rows.map((l) => ({ id: l.id, action: l.action, who: people.get(l.actorId ?? '') ?? '', shop: l.shop, note: noteOf(l.data), data: l.data, createdAt: l.createdAt })) };
  }

  private async names(ids: (string | null)[]) {
    const where = { id: { in: [...new Set(ids.filter((id): id is string => !!id))] } };
    const [users, admins] = await Promise.all([this.prisma.user.findMany({ where }), this.prisma.admin.findMany({ where, select: { id: true, email: true } })]);
    return new Map([...users.map((u) => [u.id, u.name || u.phone || u.email] as const), ...admins.map((a) => [a.id, a.email] as const)]);
  }

  async log(admin: Admin, shopId: string | null, action: string, note: string, more: Prisma.InputJsonObject = {}) {
    await this.prisma.auditLog.create({ data: { shopId, actorId: admin.id, action: `admin.${action}`, entity: 'shop', entityId: shopId, data: { note, ...more } } });
  }
}

const noteOf = (data: Prisma.JsonValue) => (data && typeof data === 'object' && !Array.isArray(data) && typeof data.note === 'string' ? data.note : '');
