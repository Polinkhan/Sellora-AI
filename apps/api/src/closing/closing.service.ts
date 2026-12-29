import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma, type User } from '@sellora/db';
import { CLOSED_DAYS } from '@sellora/shared';
import { lockShop } from '../common/lock';
import { config } from '../config';
import { DomainsService } from '../domains/domains.module';
import { JobsService } from '../jobs/jobs.service';
import { MediaService } from '../media/media.service';
import { ChannelsService } from '../meta/channels.service';
import { PrismaService } from '../prisma/prisma.service';
import { NoticesService } from '../codes/notices.service';

type Tx = Prisma.TransactionClient;
const DAY_MS = 24 * 60 * 60_000;

/** Closes a shop, and deletes it with everything in it after 30 days. Until then its owner can open it again. */
@Injectable()
export class ClosingService {
  private readonly logger = new Logger('Closing');

  constructor(
    private readonly prisma: PrismaService,
    private readonly channels: ChannelsService,
    private readonly domains: DomainsService,
    private readonly media: MediaService,
    private readonly notices: NoticesService,
    jobs: JobsService,
  ) {
    jobs.every('shops.delete', 60 * 60_000, () => this.sweep());
  }

  /** `typed` is the shop's name, written out by the owner so that nobody closes a shop by accident. */
  async close(shopId: string, user: Pick<User, 'id'>, typed: string) {
    const shop = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    if (typed.trim() !== shop.name.trim()) throw new BadRequestException({ error: 'name_differs', message: "That isn't the shop's name. Type it exactly as it is written here." });
    return this.schedule(shopId, user, {});
  }

  async schedule(shopId: string, user: Pick<User, 'id'>, data: Prisma.InputJsonObject) {
    const deleteAt = new Date(Date.now() + CLOSED_DAYS * DAY_MS);
    const { count } = await this.prisma.shop.updateMany({ where: { id: shopId, deleteAt: null }, data: { deleteAt } });
    if (!count) throw new ConflictException({ error: 'already_closed', message: 'This shop is closed already.' });
    await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'shop.closed', entity: 'shop', entityId: shopId, data: { deleteAt: deleteAt.toISOString(), ...data } } });
    await this.tell(shopId, deleteAt);
    return { deleteAt };
  }

  async reopen(shopId: string, user: Pick<User, 'id'>) {
    const { count } = await this.prisma.shop.updateMany({ where: { id: shopId, deleteAt: { gt: new Date() } }, data: { deleteAt: null } });
    if (count) await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'shop.reopened', entity: 'shop', entityId: shopId } });
    return { deleteAt: null };
  }

  /** So an owner notices when someone else got into the account. */
  private async tell(shopId: string, deleteAt: Date) {
    const owner = await this.prisma.shopMember.findFirst({ where: { shopId, role: 'owner' }, include: { user: true, shop: { select: { name: true } } } });
    if (!owner) return;
    const bn = owner.user.language === 'bn';
    const day = deleteAt.toLocaleDateString(bn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' });
    const link = `${config().CONSOLE_URL}/settings`;
    const { name } = owner.shop;
    const sms = bn
      ? `Sellora AI: ${name} বন্ধ হয়েছে, ${day} সব তথ্যসহ মুছে যাবে। রাখতে চাইলে খুলুন: ${link}`
      : `Sellora AI: ${name} is closed and will be deleted on ${day}. To keep it, open: ${link}`;
    const mail = bn
      ? { title: `${name} বন্ধ হয়েছে`, body: `${day} দোকানটি সব তথ্যসহ মুছে যাবে। রাখতে চাইলে তার আগে আবার খুলুন। আপনি বন্ধ না করে থাকলে এখনই দেখুন।`, action: 'সেটিংস খুলুন' }
      : { title: `${name} is closed`, body: `The shop and everything in it will be deleted on ${day}. To keep it, open it again before then. If you didn't close it yourself, look now.`, action: 'Open settings' };
    await this.notices.send(owner.user, { sms, mail: { ...mail, language: owner.user.language, link } }).catch((e) => this.logger.error(`Closing notice for ${shopId}: ${e}`));
  }

  async sweep() {
    const due = await this.prisma.shop.findMany({ where: { deleteAt: { lte: new Date() } }, select: { id: true }, take: 20 });
    for (const { id } of due) await this.erase(id).catch((e) => this.logger.error(`ALERT shop ${id} could not be deleted: ${e}`));
  }

  /** Only for a shop whose time has come. */
  async erase(shopId: string) {
    // Outside services and files first: once the rows are gone, nobody would know about them.
    await this.channels.disconnectAll(shopId);
    await this.domains.forget(shopId);
    await this.media.removeAll(shopId);
    await this.prisma.$transaction(
      async (tx) => {
        await lockShop(tx, shopId);
        const shop = await tx.shop.findUnique({ where: { id: shopId }, include: { members: { select: { userId: true } } } });
        if (!shop?.deleteAt || shop.deleteAt > new Date()) return;
        await this.passOnPlan(tx, shopId);
        await tx.payment.updateMany({ where: { shopId }, data: { shopName: shop.name } });
        await tx.auditLog.deleteMany({ where: { shopId } });
        await tx.shop.delete({ where: { id: shopId } });
        await tx.user.deleteMany({ where: { id: { in: shop.members.map((m) => m.userId) }, memberships: { none: {} } } });
        await tx.auditLog.create({ data: { action: 'shop.deleted', entity: 'shop', entityId: shopId, data: { subdomain: shop.subdomain } } });
      },
      { timeout: 120_000 },
    );
  }

  /** The owner's other shops keep the plan that was paid for. The oldest one carries it from now on. */
  private async passOnPlan(tx: Tx, shopId: string) {
    const heir = await tx.subscription.findFirst({ where: { parentId: shopId }, orderBy: { createdAt: 'asc' } });
    if (!heir) return;
    const { plan, status, cycle, periodStart, periodEnd, paid, nextPlan, creditsUntil, reminded } = await tx.subscription.findUniqueOrThrow({ where: { shopId } });
    const { smsExtra } = await tx.shop.findUniqueOrThrow({ where: { id: shopId } });
    await tx.subscription.update({ where: { id: heir.id }, data: { parentId: null, plan, status, cycle, periodStart, periodEnd, paid, nextPlan, creditsUntil, reminded } });
    await tx.subscription.updateMany({ where: { parentId: shopId }, data: { parentId: heir.shopId } });
    await tx.creditGrant.updateMany({ where: { shopId, remaining: { gt: 0 } }, data: { shopId: heir.shopId } });
    await tx.shop.update({ where: { id: heir.shopId }, data: { smsExtra: { increment: smsExtra } } });
  }

  /** For people who only help in other people's shops. An owner's account goes with their last shop. */
  async deleteUser(user: User) {
    if (await this.prisma.shopMember.count({ where: { userId: user.id, role: 'owner' } })) {
      throw new ConflictException({ error: 'owns_shop', message: 'Close your shop first. Your account is deleted together with your last shop.' });
    }
    await this.prisma.user.delete({ where: { id: user.id } });
  }
}
