import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { User } from '@sellora/db';
import { INVITE_DAYS, maskPhone, type InviteStaffInput, type StaffRole } from '@sellora/shared';
import { lockShop } from '../common/lock';
import { config } from '../config';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { SMS_PROVIDER, type SmsProvider } from '../sms/sms';

const DAY = 24 * 60 * 60_000;

@Injectable()
export class StaffService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
  ) {}

  async list(shopId: string) {
    const [members, invites] = await Promise.all([
      this.prisma.shopMember.findMany({ where: { shopId }, include: { user: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.shopInvite.findMany({ where: { shopId, expiresAt: { gt: new Date() } }, orderBy: { createdAt: 'desc' } }),
    ]);
    return {
      members: members.map((m) => ({ id: m.id, name: m.user.name, phone: m.user.phone, email: m.user.email, role: m.role })),
      invites: invites.map((i) => ({ id: i.id, phone: i.phone, role: i.role, expiresAt: i.expiresAt })),
    };
  }

  /** Invites a phone number. Inviting it again changes the role and gives it a fresh week. */
  async invite(shopId: string, user: User, { phone, role }: InviteStaffInput) {
    const expiresAt = new Date(Date.now() + INVITE_DAYS * DAY);
    const { shop, isNew } = await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      if (await tx.shopMember.count({ where: { shopId, user: { phone } } })) {
        throw new ConflictException({ error: 'already_member', message: 'This person already works in your shop.' });
      }
      await tx.shopInvite.deleteMany({ where: { shopId, expiresAt: { lte: new Date() } } });
      const existing = await tx.shopInvite.findUnique({ where: { shopId_phone: { shopId, phone } } });
      const staff = await tx.shopMember.count({ where: { shopId, role: { not: 'owner' } } });
      const invited = await tx.shopInvite.count({ where: { shopId } });
      if (!existing) await this.plans.requireRoom(shopId, 'staff', staff + invited + 1, tx);
      await tx.shopInvite.upsert({
        where: { shopId_phone: { shopId, phone } },
        create: { shopId, phone, role, expiresAt, invitedById: user.id },
        update: { role, expiresAt },
      });
      await tx.auditLog.create({
        data: { shopId, actorId: user.id, action: 'staff.invited', entity: 'shop', entityId: shopId, data: { phone: maskPhone(phone), role } },
      });
      return { shop: await tx.shop.findUniqueOrThrow({ where: { id: shopId } }), isNew: !existing };
    });
    // Only the first invitation sends an SMS, so changing a role can't be used to message someone over and over.
    if (isNew) await this.sms.send(phone, `${shop.name} invited you to help run their shop on Sellora AI. Sign in with this number: ${config().CONSOLE_URL}`);
    return this.list(shopId);
  }

  async cancelInvite(shopId: string, id: string) {
    await this.prisma.shopInvite.deleteMany({ where: { id, shopId } });
    return this.list(shopId);
  }

  async setRole(shopId: string, user: User, memberId: string, role: StaffRole) {
    const { count } = await this.prisma.shopMember.updateMany({
      where: { id: memberId, shopId, role: { not: 'owner' } },
      data: { role },
    });
    if (!count) throw notFound();
    await this.log(shopId, user, 'staff.role_changed', memberId, { role });
    return this.list(shopId);
  }

  /** Takes effect at once: every request checks the membership. */
  async remove(shopId: string, user: User, memberId: string) {
    const { count } = await this.prisma.shopMember.deleteMany({ where: { id: memberId, shopId, role: { not: 'owner' } } });
    if (!count) throw notFound();
    await this.log(shopId, user, 'staff.removed', memberId, {});
    return this.list(shopId);
  }

  /** Invitations go to phone numbers, so without one there are none. */
  async mine(user: User) {
    if (!user.phone) return [];
    const invites = await this.prisma.shopInvite.findMany({
      where: { phone: user.phone, expiresAt: { gt: new Date() } },
      include: { shop: { select: { name: true } } },
    });
    return invites.map((i) => ({ id: i.id, shopName: i.shop.name, role: i.role }));
  }

  async answer(user: User, id: string, accept: boolean) {
    const { phone } = user;
    await this.prisma.$transaction(async (tx) => {
      const invite = phone && (await tx.shopInvite.findFirst({ where: { id, phone, expiresAt: { gt: new Date() } } }));
      if (!invite) {
        throw new NotFoundException({ error: 'invite_not_found', message: 'This invitation is no longer open. Ask the shop to send a new one.' });
      }
      await tx.shopInvite.delete({ where: { id } });
      if (!accept) return;
      await tx.shopMember.create({ data: { shopId: invite.shopId, userId: user.id, role: invite.role } });
      await tx.auditLog.create({
        data: { shopId: invite.shopId, actorId: user.id, action: 'staff.joined', entity: 'user', entityId: user.id, data: { role: invite.role } },
      });
    });
  }

  private log(shopId: string, user: User, action: string, entityId: string, data: object) {
    return this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action, entity: 'shop_member', entityId, data } });
  }
}

function notFound() {
  return new NotFoundException({ error: 'member_not_found', message: 'This person no longer works in your shop.' });
}
