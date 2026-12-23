import { Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@sellora/db';
import type { BlockInput, OrderRulesInput } from '@sellora/shared';
import { smsReady } from '../codes/codes.service';
import { PrismaService } from '../prisma/prisma.service';

const RULES = { verifyMode: true, verifyAbove: true, maxPerOrder: true, blockAction: true, saveIncomplete: true } as const;

/** A shop's order rules and blocklist. */
@Injectable()
export class ChecksService {
  constructor(private readonly prisma: PrismaService) {}

  async get(shopId: string) {
    const [rules, blocklist] = await Promise.all([
      this.prisma.shop.findUniqueOrThrow({ where: { id: shopId }, select: RULES }),
      this.prisma.block.findMany({
        where: { shopId },
        orderBy: { createdAt: 'desc' },
        select: { id: true, kind: true, value: true, note: true },
      }),
    ]);
    return { rules, blocklist, smsReady: smsReady() };
  }

  async updateRules(shopId: string, user: User, input: OrderRulesInput) {
    await this.prisma.$transaction([
      this.prisma.shop.update({ where: { id: shopId }, data: input }),
      this.prisma.auditLog.create({
        data: { shopId, actorId: user.id, action: 'shop.order_rules_changed', entity: 'shop', entityId: shopId, data: input },
      }),
    ]);
    return this.get(shopId);
  }

  async block(shopId: string, { kind, value, note }: BlockInput) {
    await this.prisma.block.upsert({
      where: { shopId_kind_value: { shopId, kind, value } },
      create: { shopId, kind, value, note },
      update: { note },
    });
    return this.get(shopId);
  }

  async unblock(shopId: string, id: string) {
    const { count } = await this.prisma.block.deleteMany({ where: { id, shopId } });
    if (!count) throw new NotFoundException({ error: 'block_not_found', message: 'This was already removed.' });
    return this.get(shopId);
  }
}
