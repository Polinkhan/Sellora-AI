import { ForbiddenException, Global, Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@sellora/db';
import { ORDER_LEEWAY, PLAN_FEATURES, PLAN_NAMES, dhakaMonth, dhakaMonthStart, type Plan, type PlanFeatures } from '@sellora/shared';
import { PrismaService } from '../prisma/prisma.service';

type Reader = Prisma.TransactionClient | PrismaService;

/** What a shop's plan allows. Every plan check in the API goes through here. */
@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async features(shopId: string, db: Reader = this.prisma): Promise<PlanFeatures & { plan: Plan; paused: boolean }> {
    const sub = await db.subscription.findUnique({ where: { shopId }, select: { plan: true, status: true, shop: { select: { status: true, deleteAt: true } } } });
    const plan = sub?.plan ?? 'basic';
    const paused = sub?.status === 'expired' || sub?.shop.status === 'suspended' || !!sub?.shop.deleteAt;
    // A paused shop keeps its data, but nothing goes out in its name.
    return { plan, paused, ...PLAN_FEATURES[plan], ...(paused ? { ai: false, facebookPages: false, whatsapp: 'off' as const, marketing: false, customDomain: false } : {}) };
  }

  /** Throws when the shop would go over its plan's limit. `after` is the count once the change is made. */
  async requireRoom(shopId: string, what: 'products' | 'staff' | 'couriers', after: number, db: Reader = this.prisma): Promise<void> {
    const features = await this.features(shopId, db);
    const limit = features[what];
    if (limit === null || after <= limit) return;
    const name = PLAN_NAMES[features.plan];
    const words = {
      products: `Your ${name} plan includes ${limit} products. Archive some, or move to a larger plan.`,
      staff: `Your ${name} plan includes ${limit} staff. Remove someone, or move to a larger plan.`,
      couriers: `Your ${name} plan includes ${limit} courier. Disconnect it first, or move to a larger plan.`,
    };
    throw planError(words[what]);
  }

  /** After moving to a smaller plan, the products it has no room for stay on sale but can't be edited. */
  async requireEditable(shopId: string, product: { id: string; createdAt: Date }, db: Reader = this.prisma): Promise<void> {
    const { products, plan } = await this.features(shopId, db);
    if (products === null) return;
    const older = await db.product.count({
      where: { shopId, status: { not: 'archived' }, OR: [{ createdAt: { lt: product.createdAt } }, { createdAt: product.createdAt, id: { lt: product.id } }] },
    });
    if (older >= products) throw planError(`Your ${PLAN_NAMES[plan]} plan includes ${products} products, and this one is past that. Archive others, or move to a larger plan.`);
  }

  /** Whether one more order fits this month. Buyers get a little room past the limit. */
  async hasOrderRoom(shopId: string, fromBuyer: boolean, db: Reader = this.prisma): Promise<boolean> {
    const { ordersPerMonth } = await this.features(shopId, db);
    if (ordersPerMonth === null) return true;
    const used = await db.order.count({ where: { shopId, createdAt: { gte: dhakaMonthStart() } } });
    return used < ordersPerMonth * (fromBuyer ? ORDER_LEEWAY : 1);
  }

  /* SMS codes. Shops under one plan share them. */

  private async payer(shopId: string) {
    const sub = await this.prisma.subscription.findUnique({ where: { shopId }, select: { parentId: true } });
    return sub?.parentId ?? shopId;
  }

  async sms(shopId: string) {
    const payer = await this.payer(shopId);
    const [{ smsCodes }, usage, shop] = await Promise.all([
      this.features(payer),
      this.prisma.smsUsage.findUnique({ where: { shopId_month: { shopId: payer, month: dhakaMonth() } } }),
      this.prisma.shop.findUnique({ where: { id: payer }, select: { smsExtra: true } }),
    ]);
    const used = usage?.used ?? 0;
    const extra = shop?.smsExtra ?? 0;
    return { payer, quota: smsCodes, used, extra, left: Math.max(0, smsCodes - used) + extra };
  }

  /** Counts one code: from the plan first, then from the bought ones. */
  async useSms(shopId: string) {
    const { payer, quota, used } = await this.sms(shopId);
    if (used >= quota) {
      const { count } = await this.prisma.shop.updateMany({ where: { id: payer, smsExtra: { gt: 0 } }, data: { smsExtra: { decrement: 1 } } });
      if (count) return;
    }
    const month = dhakaMonth();
    await this.prisma.smsUsage.upsert({ where: { shopId_month: { shopId: payer, month } }, create: { shopId: payer, month, used: 1 }, update: { used: { increment: 1 } } });
  }
}

export function planError(message: string) {
  return new ForbiddenException({ error: 'plan_limit', message });
}

@Global()
@Module({ providers: [PlansService], exports: [PlansService] })
export class PlansModule {}
