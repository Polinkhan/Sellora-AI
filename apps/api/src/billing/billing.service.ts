import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { type Payment, type Prisma, type Subscription, type User } from '@sellora/db';
import {
  CREDIT_TOPUP,
  DAY_MS,
  GRACE_DAYS,
  PLANS,
  PLAN_FEATURES,
  PLAN_NAMES,
  REMIND_DAYS,
  SMS_TOPUP,
  addMonths,
  dhakaMonthStart,
  formatTaka,
  quote,
  type CheckoutInput,
  type NextPlanInput,
} from '@sellora/shared';
import { SwitchesService } from '../admin/switches.service';
import { lockShop } from '../common/lock';
import { OutsideError } from '../common/outside';
import { config } from '../config';
import { CreditsService } from '../credits/credits.service';
import { JobsService } from '../jobs/jobs.service';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { NoticesService } from '../codes/notices.service';
import { PayProvider } from './payments';

type Tx = Prisma.TransactionClient;
const MINUTE = 60_000;
/** A payment nobody finished. The provider's own page closes much earlier. */
const GIVE_UP_MS = 2 * DAY_MS;

/** Plans, payments and what happens when a period ends. One subscription can cover several shops of one owner. */
@Injectable()
export class BillingService {
  private readonly logger = new Logger('Billing');

  constructor(
    private readonly prisma: PrismaService,
    private readonly pay: PayProvider,
    private readonly credits: CreditsService,
    private readonly plans: PlansService,
    private readonly notices: NoticesService,
    private readonly switches: SwitchesService,
    jobs: JobsService,
  ) {
    jobs.every('billing.sweep', 15 * MINUTE, () => this.sweep());
    jobs.every('billing.payments', 2 * MINUTE, () => this.checkWaiting());
  }

  get ready() {
    return config().PAYMENTS_PROVIDER !== 'off';
  }

  async overview(shopId: string) {
    const sub = await this.prisma.subscription.findUniqueOrThrow({ where: { shopId } });
    const [products, staff, orders, sms, payments] = await Promise.all([
      this.prisma.product.count({ where: { shopId, status: { not: 'archived' } } }),
      this.prisma.shopMember.count({ where: { shopId, role: { not: 'owner' } } }),
      this.prisma.order.count({ where: { shopId, createdAt: { gte: dhakaMonthStart() } } }),
      sub.parentId ? null : this.plans.sms(shopId),
      this.prisma.payment.findMany({ where: { shopId, status: { in: ['paid', 'review', 'refunded'] } }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const f = PLAN_FEATURES[sub.plan];
    return {
      ready: this.ready,
      plan: sub.plan,
      status: sub.status,
      cycle: sub.cycle,
      periodEnd: sub.periodEnd,
      pausesAt: new Date(sub.periodEnd.getTime() + GRACE_DAYS * DAY_MS),
      nextPlan: sub.nextPlan,
      /** Another shop of the owner pays for this one. */
      covered: !!sub.parentId,
      usage: {
        orders: { used: orders, limit: f.ordersPerMonth },
        products: { used: products, limit: f.products },
        staff: { used: staff, limit: f.staff },
        sms: sms && { used: sms.used, limit: sms.quota, extra: sms.extra },
      },
      quotes: sub.parentId ? null : Object.fromEntries(PLANS.map((p) => [p, { monthly: quote(sub, p, 'monthly'), yearly: quote(sub, p, 'yearly') }])),
      payments: payments.map(paymentView),
    };
  }

  /* Paying */

  async checkout(shopId: string, user: User, input: CheckoutInput) {
    if (!this.ready) throw new ForbiddenException({ error: 'payments_off', message: 'Paying opens soon. Your shop keeps working until then.' });
    await this.switches.requireOn('payments', 'Paying is off for a short while. Try again later.');
    const sub = await this.prisma.subscription.findUniqueOrThrow({ where: { shopId }, include: { shop: true } });
    if (sub.parentId) throw new BadRequestException({ error: 'covered', message: 'Your other shop pays for this one. Change the plan there.' });
    const price = this.price(sub, input);
    // The payment company insists on a number. People who signed up with an email may not have given one.
    const phone = user.phone ?? sub.shop.contactPhone;
    if (!phone) throw new BadRequestException({ error: 'phone_needed', message: 'The payment page needs a mobile number. Add one in Settings first.' });
    // An older payment page left open could still be paid. The price worked out for it may no longer be right.
    await this.prisma.payment.updateMany({ where: { shopId, status: 'pending', kind: input.kind }, data: { status: 'cancelled' } });
    const payment = await this.prisma.payment.create({ data: { shopId, kind: input.kind, createdById: user.id, ...price } });
    try {
      const url = await this.pay.start({ id: payment.id, amount: payment.amount, title: title(payment), customer: { name: user.name || sub.shop.name, phone } });
      return { id: payment.id, url };
    } catch (e) {
      await this.prisma.payment.update({ where: { id: payment.id }, data: { status: 'failed', problem: String(e).slice(0, 300) } });
      this.logger.error(`Payment ${payment.id} did not start: ${e}`);
      if (e instanceof OutsideError) throw new BadRequestException({ error: 'payment_not_started', message: "The payment page didn't open. Try again in a few minutes. Nothing was charged." });
      throw e;
    }
  }

  private price(sub: Subscription, input: CheckoutInput) {
    if (input.kind === 'subscription') {
      const q = quote(sub, input.plan, input.cycle);
      if (q.action === 'later') throw new ConflictException({ error: 'later', message: 'A smaller plan starts when your current period ends. Choose it for the next period.' });
      if (q.action === 'none') {
        throw new ConflictException({ error: q.why, message: q.why === 'prepaid' ? 'You have paid more than a year ahead already.' : 'What is left of your current plan is worth more than a month of this one. Choose the yearly price.' });
      }
      return { plan: input.plan, cycle: input.cycle, amount: q.amount, discount: q.discount, quotedEnd: sub.periodEnd };
    }
    if (sub.status === 'expired') throw new ConflictException({ error: 'paused', message: 'Pay for a plan first.' });
    if (input.kind === 'credits') {
      if (!PLAN_FEATURES[sub.plan].ai) throw new ConflictException({ error: 'plan_limit', message: 'AI is part of the Starter plan and larger ones.' });
      return { quantity: CREDIT_TOPUP.quantity, amount: CREDIT_TOPUP.price };
    }
    if (!PLAN_FEATURES[sub.plan].fullOrderChecks) throw new ConflictException({ error: 'plan_limit', message: 'Phone codes are part of the Starter plan and larger ones.' });
    return { quantity: SMS_TOPUP.quantity, amount: SMS_TOPUP.price };
  }

  async payment(shopId: string, id: string) {
    const p = await this.prisma.payment.findFirst({ where: { id, shopId }, include: { shop: true } });
    if (!p) throw new NotFoundException({ error: 'payment_not_found', message: 'Payment not found.' });
    return { ...paymentView(p), shop: { name: p.shop!.name, address: p.shop!.address } };
  }

  /** Asks the payment company what happened, and acts on it once. Safe to call at any time, from anywhere. */
  async settle(id: string): Promise<Payment | null> {
    const p = await this.prisma.payment.findUnique({ where: { id } });
    if (!p || p.status === 'paid' || p.status === 'review' || p.status === 'refunded') return p;
    const open = { id, status: { in: ['pending' as const, 'failed' as const, 'cancelled' as const] } };
    const answer = await this.pay.check(id);
    if (answer.state === 'waiting') {
      const old = p.createdAt.getTime() < Date.now() - GIVE_UP_MS;
      await this.prisma.payment.updateMany({ where: { id, status: 'pending' }, data: { checkedAt: new Date(), ...(old ? { status: 'failed' as const } : {}) } });
    } else if (answer.state === 'failed') {
      await this.prisma.payment.updateMany({ where: { id, status: 'pending' }, data: { status: 'failed' } });
    } else {
      const facts = { method: answer.method, reference: answer.reference, paidAt: new Date() };
      const problem = answer.amount !== p.amount ? `Paid ${formatTaka(answer.amount)} instead of ${formatTaka(p.amount)}.` : answer.risky ? 'The payment company marked it as risky.' : null;
      if (problem) await this.review(open, facts, problem);
      else await this.prisma.$transaction((tx) => this.apply(tx, p, facts, open));
    }
    return this.prisma.payment.findUnique({ where: { id } });
  }

  private async review(where: Prisma.PaymentWhereInput, facts: Prisma.PaymentUpdateManyMutationInput, problem: string, tx: Tx | PrismaService = this.prisma) {
    const { count } = await tx.payment.updateMany({ where, data: { ...facts, status: 'review', problem } });
    if (count) this.logger.error(`ALERT payment ${String(where.id)} needs a look: ${problem}`);
  }

  /** Gives the shop what was paid for. `checked` = a person decided that the price paid is fine. */
  async apply(tx: Tx, p: Payment, facts: Prisma.PaymentUpdateManyMutationInput, where: Prisma.PaymentWhereInput, checked = false) {
    const { shopId } = p;
    if (!shopId) return this.review(where, facts, 'The shop was deleted before the payment arrived.', tx);
    await lockShop(tx, shopId);
    const sub = await tx.subscription.findUniqueOrThrow({ where: { shopId } });
    let period: { periodStart: Date; periodEnd: Date } | null = null;
    if (p.kind === 'subscription') {
      const q = quote(sub, p.plan!, p.cycle!);
      const changed = !checked && p.discount > 0 && (sub.status !== 'active' || sub.periodEnd.getTime() !== p.quotedEnd?.getTime());
      if (!('amount' in q) || changed) return this.review(where, facts, 'The plan changed between opening the payment page and paying.', tx);
      period = { periodStart: q.action === 'renew' ? sub.periodEnd : q.periodStart, periodEnd: q.periodEnd };
      const { count } = await tx.payment.updateMany({ where, data: { ...facts, ...period, status: 'paid', problem: null } });
      if (!count) return;
      const price = PLAN_FEATURES[p.plan!][p.cycle!];
      const fresh = q.action !== 'renew';
      // The first month's credits run until the first monthly date of the new period.
      const creditsUntil = fresh ? addMonths(q.periodEnd, p.cycle === 'yearly' ? -11 : 0) : sub.creditsUntil;
      await tx.subscription.update({
        where: { shopId },
        data: { plan: p.plan!, cycle: p.cycle!, status: 'active', periodStart: q.periodStart, periodEnd: q.periodEnd, paid: fresh ? price : sub.paid + price, nextPlan: null, reminded: '', creditsUntil },
      });
      if (fresh) {
        await this.credits.dropMonthly(tx, shopId);
        await this.credits.grant(tx, shopId, 'monthly', PLAN_FEATURES[p.plan!].credits, creditsUntil!);
      }
      await this.cover(tx, shopId);
    } else {
      const { count } = await tx.payment.updateMany({ where, data: { ...facts, status: 'paid', problem: null } });
      if (!count) return;
      if (p.kind === 'credits') await this.credits.grant(tx, shopId, 'topup', p.quantity!, new Date(Date.now() + CREDIT_TOPUP.days * DAY_MS));
      else await tx.shop.update({ where: { id: shopId }, data: { smsExtra: { increment: p.quantity! } } });
    }
    await tx.auditLog.create({ data: { shopId, actorId: p.createdById, action: 'payment.received', entity: 'payment', entityId: p.id, data: { kind: p.kind, plan: p.plan, amount: p.amount } } });
  }

  /** Payments whose answer never reached us. */
  async checkWaiting() {
    if (!this.ready) return;
    const now = Date.now();
    const waiting = await this.prisma.payment.findMany({
      where: {
        OR: [
          { status: 'pending', createdAt: { lt: new Date(now - 3 * MINUTE) }, checkedAt: { lt: new Date(now - 10 * MINUTE) } },
          // An older page can still be paid after a newer one was opened.
          { status: { in: ['cancelled', 'failed'] }, createdAt: { gt: new Date(now - GIVE_UP_MS) }, checkedAt: { lt: new Date(now - 60 * MINUTE) } },
        ],
      },
      take: 50,
    });
    for (const { id } of waiting) {
      await this.prisma.payment.update({ where: { id }, data: { checkedAt: new Date() } });
      await this.settle(id).catch((e) => this.logger.warn(`Payment ${id}: ${e}`));
    }
  }

  /* Plans */

  async chooseNext(shopId: string, user: User, { plan }: NextPlanInput) {
    const sub = await this.prisma.subscription.findUniqueOrThrow({ where: { shopId } });
    if (sub.parentId || sub.status !== 'active') throw new ConflictException({ error: 'not_active', message: 'You can choose any plan when you pay.' });
    if (plan && PLANS.indexOf(plan) >= PLANS.indexOf(sub.plan)) throw new BadRequestException({ error: 'not_smaller', message: 'Larger plans start at once. Pay for it now.' });
    await this.prisma.$transaction([
      this.prisma.subscription.update({ where: { shopId }, data: { nextPlan: plan } }),
      this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'plan.next_chosen', entity: 'subscription', entityId: sub.id, data: { plan } } }),
    ]);
    return this.overview(shopId);
  }

  /**
   * Gives the owner's other shops under this plan the same plan and dates. Shops the plan has no
   * room for are paused, newest first. Nothing in them is deleted.
   */
  async cover(tx: Tx, shopId: string) {
    const { plan, status, cycle, periodStart, periodEnd } = await tx.subscription.findUniqueOrThrow({ where: { shopId } });
    const children = await tx.subscription.findMany({ where: { parentId: shopId }, orderBy: { createdAt: 'asc' } });
    for (const [i, child] of children.entries()) {
      const fits = i + 1 < PLAN_FEATURES[plan].shops;
      await tx.subscription.update({ where: { id: child.id }, data: { plan, cycle, periodStart, periodEnd, status: fits ? status : 'expired' } });
    }
  }

  /** Ends periods, gives monthly credits and reminds sellers. */
  async sweep() {
    const now = new Date();
    const graceOver = new Date(now.getTime() - GRACE_DAYS * DAY_MS);
    // Without a way to pay, nobody can be late.
    if (this.ready) {
      await this.end({ status: { in: ['trial', 'active'] }, periodEnd: { lte: now } }, 'grace');
      await this.end({ status: 'grace', periodEnd: { lte: graceOver } }, 'expired');
    }

    const due = await this.prisma.subscription.findMany({ where: { status: 'active', parentId: null, creditsUntil: { lte: now } }, take: 500 });
    for (const { shopId } of due) {
      await this.prisma.$transaction(async (tx) => {
        await lockShop(tx, shopId);
        const sub = await tx.subscription.findUniqueOrThrow({ where: { shopId } });
        if (sub.status !== 'active' || !sub.creditsUntil || sub.creditsUntil > now || sub.creditsUntil >= sub.periodEnd) return;
        const until = addMonths(sub.creditsUntil, 1);
        await tx.subscription.update({ where: { shopId }, data: { creditsUntil: until } });
        await this.credits.grant(tx, shopId, 'monthly', PLAN_FEATURES[sub.plan].credits, until);
      });
    }
    if (this.ready) await this.remind(now);
  }

  private async end(where: Prisma.SubscriptionWhereInput, status: 'grace' | 'expired') {
    const ended = await this.prisma.subscription.findMany({ where: { ...where, parentId: null }, select: { shopId: true }, take: 500 });
    for (const { shopId } of ended) {
      await this.prisma.$transaction(async (tx) => {
        await lockShop(tx, shopId);
        const { count } = await tx.subscription.updateMany({ where: { ...where, shopId }, data: { status } });
        if (!count) return;
        await this.cover(tx, shopId);
        await tx.auditLog.create({ data: { shopId, action: `plan.${status}`, entity: 'subscription', entityId: shopId } });
      });
    }
  }

  /** One message for each step, in the daytime. */
  private async remind(now: Date) {
    const hour = new Date(now.getTime() + 6 * 60 * MINUTE).getUTCHours();
    if (hour < 10 || hour >= 20) return;
    const soon = new Date(now.getTime() + REMIND_DAYS[0] * DAY_MS);
    const subs = await this.prisma.subscription.findMany({
      where: { parentId: null, shop: { deleteAt: null }, OR: [{ status: { in: ['trial', 'active'] }, periodEnd: { lte: soon } }, { status: 'grace', reminded: { not: 'grace' } }, { status: 'expired', reminded: { not: 'paused' } }] },
      include: { shop: { include: { members: { where: { role: 'owner' }, include: { user: true } } } } },
      take: 500,
    });
    for (const sub of subs) {
      const days = Math.ceil((sub.periodEnd.getTime() - now.getTime()) / DAY_MS);
      const step = sub.status === 'grace' ? 'grace' : sub.status === 'expired' ? 'paused' : days <= REMIND_DAYS[1] ? '3' : sub.status === 'trial' ? '' : '7';
      const owner = sub.shop.members[0]?.user;
      if (!step || !owner || !this.notices.canReach(owner)) continue;
      const { count } = await this.prisma.subscription.updateMany({ where: { id: sub.id, reminded: { not: step } }, data: { reminded: step } });
      if (!count) continue;
      const bn = owner.language === 'bn';
      const day = (d: Date) => d.toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' });
      const [end, pause] = [day(sub.periodEnd), day(new Date(sub.periodEnd.getTime() + GRACE_DAYS * DAY_MS))];
      const link = `${config().CONSOLE_URL}/settings/plan`;
      const { name } = sub.shop;
      const sms =
        step === 'paused'
          ? bn ? `Sellora AI: ${name} এখন বন্ধ আছে। আপনার সব তথ্য আছে। চালু করতে পেমেন্ট করুন: ${link}` : `Sellora AI: ${name} is paused. Your data is safe. Pay to open it again: ${link}`
          : step === 'grace'
            ? bn ? `Sellora AI: ${name}-এর মেয়াদ শেষ হয়েছে। ${pause}-এর মধ্যে পেমেন্ট না করলে দোকান বন্ধ হবে: ${link}` : `Sellora AI: the plan of ${name} has ended. Pay by ${pause}, or the shop is paused: ${link}`
            : bn ? `Sellora AI: ${name}-এর মেয়াদ ${end} শেষ হবে। এখানে পেমেন্ট করুন: ${link}` : `Sellora AI: the plan of ${name} ends on ${end}. Pay here: ${link}`;
      const mail =
        step === 'paused'
          ? bn ? { title: `${name} এখন বন্ধ আছে`, body: 'আপনার সব তথ্য আছে। পেমেন্ট করলেই দোকান আবার চালু হবে।', action: 'দোকান চালু করুন' } : { title: `${name} is paused`, body: 'Your data is safe. Pay for a plan and the shop opens again.', action: 'Open it again' }
          : step === 'grace'
            ? bn ? { title: `${name}-এর মেয়াদ শেষ হয়েছে`, body: `${pause}-এর মধ্যে পেমেন্ট না করলে দোকান বন্ধ হবে।`, action: 'পেমেন্ট করুন' } : { title: `The plan of ${name} has ended`, body: `Pay by ${pause}, or the shop is paused.`, action: 'Pay now' }
            : bn ? { title: `${name}-এর মেয়াদ ${end} শেষ হবে`, body: 'দোকান চালু রাখতে তার আগে পেমেন্ট করুন। নিজে থেকে কোনো টাকা কাটে না।', action: 'পেমেন্ট করুন' } : { title: `The plan of ${name} ends on ${end}`, body: 'Pay before then to keep the shop open. Nothing is charged by itself.', action: 'Pay now' };
      await this.notices.send(owner, { sms, mail: { ...mail, language: owner.language, link } }).catch((e) => this.logger.error(`Reminder for ${sub.shopId}: ${e}`));
    }
  }
}

export function title(p: Pick<Payment, 'kind' | 'plan' | 'cycle' | 'quantity'>): string {
  if (p.kind === 'subscription') return `Sellora AI ${PLAN_NAMES[p.plan!]}, ${p.cycle === 'yearly' ? '1 year' : '1 month'}`;
  return p.kind === 'credits' ? `${p.quantity} AI credits` : `${p.quantity} SMS codes`;
}

export const paymentView = (p: Payment) => ({
  id: p.id,
  number: p.number,
  kind: p.kind,
  status: p.status,
  plan: p.plan,
  cycle: p.cycle,
  quantity: p.quantity,
  title: title(p),
  amount: p.amount,
  discount: p.discount,
  method: p.method,
  reference: p.reference,
  periodStart: p.periodStart,
  periodEnd: p.periodEnd,
  paidAt: p.paidAt,
  createdAt: p.createdAt,
});
