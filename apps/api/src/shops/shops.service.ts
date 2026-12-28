import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Shop, type User } from '@sellora/db';
import {
  DEFAULT_THEME,
  PLAN_FEATURES,
  SUBDOMAIN_MESSAGES,
  TRIAL_CREDITS,
  TRIAL_DAYS,
  checkSubdomain,
  pageSpecSchema,
  type CreateShopInput,
  type ShopSettingsInput,
} from '@sellora/shared';
import { SwitchesService } from '../admin/switches.service';
import { checksBuyers } from '../auth/human';
import { isOpen } from '../common/open';
import { shopUrl } from '../config';
import { CreditsService } from '../credits/credits.service';
import { planError } from '../plans/plans.service';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ShopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
    private readonly switches: SwitchesService,
    private readonly plans: PlansService,
  ) {}

  async availability(raw: string): Promise<{ subdomain: string; available: boolean; message?: string }> {
    const subdomain = raw.trim().toLowerCase();
    const problem = checkSubdomain(subdomain);
    if (problem) return { subdomain, available: false, message: SUBDOMAIN_MESSAGES[problem] };
    const taken = await this.prisma.shop.findUnique({ where: { subdomain }, select: { id: true } });
    return taken
      ? { subdomain, available: false, message: SUBDOMAIN_MESSAGES.taken }
      : { subdomain, available: true };
  }

  /** Creates the shop, makes the user its owner, and starts the free trial with its credits. */
  async create(user: User, input: CreateShopInput) {
    const now = new Date();
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Two requests at once must not both see room for one more shop.
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
        const owned = await tx.shopMember.findMany({
          where: { userId: user.id, role: 'owner' },
          include: { shop: { include: { subscription: true } } },
        });
        // The first shop starts a trial. More shops are covered by a paid plan that has room for them.
        const paying = owned.map((m) => m.shop.subscription!).filter((s) => !s.parentId && (s.status === 'active' || s.status === 'grace'));
        const parent = paying.find((s) => PLAN_FEATURES[s.plan].shops > 1 + owned.filter((m) => m.shop.subscription!.parentId === s.shopId).length);
        if (owned.length && !parent) {
          const allowed = Math.max(1, ...paying.map((s) => PLAN_FEATURES[s.plan].shops));
          throw planError(`Your plan includes ${allowed} ${allowed === 1 ? 'shop' : 'shops'}. Move to ${allowed === 1 ? 'Growth or Pro' : 'a larger plan'} to open more.`);
        }
        if (!owned.length) await this.switches.requireOn('signups', 'New shops open again soon. Try again later.');
        const shop = await tx.shop.create({
          data: {
            name: input.name,
            subdomain: input.subdomain,
            category: input.category,
            defaultLanguage: input.language,
            members: { create: { userId: user.id, role: 'owner' } },
            subscription: {
              create: parent
                ? { plan: parent.plan, status: parent.status, cycle: parent.cycle, periodStart: parent.periodStart, periodEnd: parent.periodEnd, parentId: parent.shopId }
                : { plan: 'starter', status: 'trial', periodStart: now, periodEnd: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60_000) },
            },
          },
          include: { subscription: true },
        });
        if (!parent) await this.credits.grant(tx, shop.id, 'trial', TRIAL_CREDITS, shop.subscription!.periodEnd);
        await tx.user.update({
          where: { id: user.id },
          data: { sellerType: input.sellerType, language: input.language },
        });
        await tx.auditLog.create({
          data: { shopId: shop.id, actorId: user.id, action: 'shop.created', entity: 'shop', entityId: shop.id },
        });
        return shop;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({ error: 'subdomain_taken', message: SUBDOMAIN_MESSAGES.taken });
      }
      throw e;
    }
  }

  async mine(userId: string) {
    const memberships = await this.prisma.shopMember.findMany({
      where: { userId },
      include: { shop: { include: { subscription: true } } },
      orderBy: { createdAt: 'asc' },
    });
    const balances = await Promise.all(memberships.map((m) => this.credits.balance(m.shopId)));
    return memberships.map((m, i) => ({
      id: m.shop.id,
      name: m.shop.name,
      subdomain: m.shop.subdomain,
      url: shopUrl(m.shop),
      category: m.shop.category,
      role: m.role,
      plan: m.shop.subscription?.plan ?? null,
      subscriptionStatus: m.shop.subscription?.status ?? null,
      periodEnd: m.shop.subscription?.periodEnd ?? null,
      /** Closed by us, whatever the plan says. */
      suspended: m.shop.status !== 'active',
      /** Closed by its owner, and deleted at this time. */
      deleteAt: m.shop.deleteAt,
      credits: balances[i]!,
    }));
  }

  async settings(shopId: string) {
    const shop = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    return {
      name: shop.name,
      language: shop.defaultLanguage,
      contactPhone: shop.contactPhone,
      deliveryInside: shop.deliveryInside,
      deliveryOutside: shop.deliveryOutside,
      freeDeliveryMin: shop.freeDeliveryMin,
      about: shop.about,
      address: shop.address,
      facebookUrl: shop.facebookUrl,
      returnPolicy: shop.returnPolicy,
      pixelId: shop.pixelId,
      whatsappNumber: shop.whatsappNumber,
      advanceText: shop.advanceText,
    };
  }

  async updateSettings(shopId: string, user: User, input: ShopSettingsInput) {
    const { language, ...fields } = input;
    await this.prisma.$transaction([
      this.prisma.shop.update({ where: { id: shopId }, data: { ...fields, defaultLanguage: language } }),
      this.prisma.auditLog.create({
        data: {
          shopId,
          actorId: user.id,
          action: 'shop.settings_changed',
          entity: 'shop',
          entityId: shopId,
          data: input,
        },
      }),
    ]);
    return this.settings(shopId);
  }

  /** What a storefront may show about a shop. No member or billing details. */
  async publicBySubdomain(subdomain: string) {
    const shop = await this.prisma.shop.findUnique({ where: { subdomain: subdomain.toLowerCase() }, include: { subscription: { select: { status: true } } } });
    if (!shop || !isOpen(shop)) throw new NotFoundException({ error: 'shop_not_found' });
    return this.publicView(shop);
  }

  async publicById(id: string) {
    return this.publicView(await this.prisma.shop.findUniqueOrThrow({ where: { id } }));
  }

  private async publicView(shop: Shop) {
    const [home, products, categories, whatsapp, promos] = await Promise.all([
      this.prisma.page.findUnique({
        where: { shopId_key: { shopId: shop.id, key: 'home' } },
        select: { publishedVersion: { select: { spec: true } } },
      }),
      this.prisma.product.count({ where: { shopId: shop.id, status: 'active' } }),
      // Empty categories would lead buyers to an empty page.
      this.prisma.category.findMany({
        where: { shopId: shop.id, products: { some: { status: 'active' } } },
        orderBy: { position: 'asc' },
        select: { name: true, slug: true },
      }),
      this.prisma.channel.count({ where: { shopId: shop.id, kind: 'whatsapp' } }),
      this.prisma.discount.count({ where: { shopId: shop.id, active: true, OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }] } }),
    ]);
    const spec = pageSpecSchema.safeParse(home?.publishedVersion?.spec);
    return {
      name: shop.name,
      subdomain: shop.subdomain,
      url: shopUrl(shop),
      category: shop.category,
      language: shop.defaultLanguage,
      contactPhone: shop.contactPhone,
      delivery: {
        deliveryInside: shop.deliveryInside,
        deliveryOutside: shop.deliveryOutside,
        freeDeliveryMin: shop.freeDeliveryMin,
      },
      /** The home page's look is the look of the whole shop. */
      theme: (spec.success && spec.data.theme) || DEFAULT_THEME,
      /** One product is ordered straight from its page; several can go in a cart. */
      hasCart: products > 1,
      categories,
      about: shop.about,
      address: shop.address,
      facebookUrl: shop.facebookUrl,
      returnPolicy: shop.returnPolicy,
      pixelId: shop.pixelId,
      whatsappNumber: shop.whatsappNumber,
      /** Tells the order form to save a buyer's phone before they finish, and to say so. */
      savesIncomplete: shop.saveIncomplete,
      /** Order news goes out on WhatsApp, and the order form says so. */
      messagesBuyers: whatsapp > 0,
      /** The order form checks that a person fills it in. */
      checksBuyers: checksBuyers(shop),
      /** The order form has a place for a promo code only while there is one, so nobody goes looking for it. */
      hasPromo: promos > 0,
      /** The order form asks whether the buyer wants offers on WhatsApp. */
      asksOffers: whatsapp > 0 && (await this.plans.features(shop.id)).whatsapp === 'campaigns',
    };
  }
}
