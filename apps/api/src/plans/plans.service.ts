import { ForbiddenException, Global, Injectable, Module } from '@nestjs/common';
import type { Prisma } from '@sellora/db';
import { PLAN_FEATURES, PLAN_NAMES, type Plan, type PlanFeatures } from '@sellora/shared';
import { PrismaService } from '../prisma/prisma.service';

type Reader = Prisma.TransactionClient | PrismaService;

/** What a shop's plan allows. Every plan check in the API goes through here. */
@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async features(shopId: string, db: Reader = this.prisma): Promise<PlanFeatures & { plan: Plan }> {
    const plan = (await db.subscription.findUnique({ where: { shopId }, select: { plan: true } }))?.plan ?? 'basic';
    return { plan, ...PLAN_FEATURES[plan] };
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
}

export function planError(message: string) {
  return new ForbiddenException({ error: 'plan_limit', message });
}

@Global()
@Module({ providers: [PlansService], exports: [PlansService] })
export class PlansModule {}
