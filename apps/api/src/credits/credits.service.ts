import { ForbiddenException, Global, Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@sellora/db';
import { lockShop } from '../common/lock';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;
export type PaidFrom = { grantId: string; amount: number }[];
export type GrantKind = 'trial' | 'monthly' | 'topup' | 'gift';

const usable = () => ({ remaining: { gt: 0 }, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] });

/** AI credits. CreditGrant holds what is left; CreditLedger is the history a seller can read. */
@Injectable()
export class CreditsService {
  constructor(
    private readonly prisma: PrismaService,
    jobs: JobsService,
  ) {
    jobs.every('credits.expire', 60 * 60_000, () => this.expire());
  }

  /** Shops under one plan share its credits, which belong to the shop that pays. */
  private async payer(shopId: string, db: Tx | PrismaService = this.prisma): Promise<string> {
    return (await db.subscription.findUnique({ where: { shopId }, select: { parentId: true } }))?.parentId ?? shopId;
  }

  async balance(shopId: string, db: Tx | PrismaService = this.prisma): Promise<number> {
    const { _sum } = await db.creditGrant.aggregate({ where: { shopId: await this.payer(shopId, db), ...usable() }, _sum: { remaining: true } });
    return _sum.remaining ?? 0;
  }

  async grant(tx: Tx, shopId: string, kind: GrantKind, amount: number, expiresAt: Date | null) {
    if (amount <= 0) return;
    await tx.creditGrant.create({ data: { shopId, kind, amount, remaining: amount, expiresAt } });
    await tx.creditLedger.create({ data: { shopId, delta: amount, reason: `${kind}_grant` } });
  }

  /** Two shops of one plan must not both spend the last credits, or spend them while they are being replaced. */
  private async lockCredits(tx: Tx, payer: string) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`credits:${payer}`}))`;
  }

  /** A new plan's credits take the place of what is left of the old plan's. */
  async dropMonthly(tx: Tx, shopId: string) {
    await this.lockCredits(tx, shopId);
    const old = await tx.creditGrant.findMany({ where: { shopId, kind: 'monthly', remaining: { gt: 0 } } });
    const left = old.reduce((n, g) => n + g.remaining, 0);
    if (!left) return;
    await tx.creditGrant.updateMany({ where: { id: { in: old.map((g) => g.id) } }, data: { remaining: 0 } });
    await tx.creditLedger.create({ data: { shopId, delta: -left, reason: 'expired' } });
  }

  /** Takes credits before the work starts, from the grants that expire first. */
  async take(tx: Tx, forShop: string, amount: number, jobId: string | null, reason = 'ai_job'): Promise<PaidFrom> {
    await lockShop(tx, forShop);
    const shopId = await this.payer(forShop, tx);
    await this.lockCredits(tx, shopId);
    const grants = await tx.creditGrant.findMany({
      where: { shopId, ...usable() },
      orderBy: [{ expiresAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
    });
    const total = grants.reduce((n, g) => n + g.remaining, 0);
    if (total < amount) {
      throw new ForbiddenException({
        error: 'no_credits',
        message: `This needs ${amount} AI credits and you have ${total}. Buy more, or wait for next month's.`,
      });
    }
    const paid: PaidFrom = [];
    let left = amount;
    for (const grant of grants) {
      if (!left) break;
      const part = Math.min(left, grant.remaining);
      await tx.creditGrant.update({ where: { id: grant.id }, data: { remaining: { decrement: part } } });
      paid.push({ grantId: grant.id, amount: part });
      left -= part;
    }
    await tx.creditLedger.create({ data: { shopId, delta: -amount, reason, jobId } });
    return paid;
  }

  /** Gives a failed job's credits back to the grants that paid for it. */
  async giveBack(tx: Tx, forShop: string, paid: PaidFrom, jobId: string | null) {
    const shopId = await this.payer(forShop, tx);
    const amount = paid.reduce((n, p) => n + p.amount, 0);
    if (!amount) return;
    for (const p of paid) await tx.creditGrant.updateMany({ where: { id: p.grantId, shopId }, data: { remaining: { increment: p.amount } } });
    await tx.creditLedger.create({ data: { shopId, delta: amount, reason: 'ai_refund', jobId } });
  }

  /** Unused monthly credits don't roll over. */
  async expire(): Promise<number> {
    const old = await this.prisma.creditGrant.findMany({ where: { remaining: { gt: 0 }, expiresAt: { lte: new Date() } }, take: 1000 });
    for (const { id, shopId } of old) {
      await this.prisma.$transaction(async (tx) => {
        await lockShop(tx, shopId);
        await this.lockCredits(tx, shopId);
        const grant = await tx.creditGrant.findUnique({ where: { id } });
        if (!grant?.remaining) return;
        await tx.creditGrant.update({ where: { id }, data: { remaining: 0 } });
        await tx.creditLedger.create({ data: { shopId, delta: -grant.remaining, reason: 'expired' } });
      });
    }
    return old.length;
  }

  async summary(forShop: string) {
    const shopId = await this.payer(forShop);
    const [grants, history] = await Promise.all([
      this.prisma.creditGrant.findMany({ where: { shopId, ...usable() }, orderBy: { expiresAt: { sort: 'asc', nulls: 'last' } } }),
      this.prisma.creditLedger.findMany({ where: { shopId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    return {
      balance: grants.reduce((n, g) => n + g.remaining, 0),
      grants: grants.map((g) => ({ kind: g.kind, amount: g.amount, remaining: g.remaining, expiresAt: g.expiresAt })),
      history: history.map((h) => ({ delta: h.delta, reason: h.reason, createdAt: h.createdAt })),
    };
  }
}

@Global()
@Module({ providers: [CreditsService], exports: [CreditsService] })
export class CreditsModule {}
