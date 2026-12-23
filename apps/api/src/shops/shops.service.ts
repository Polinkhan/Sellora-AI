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
import { CreditsService } from '../credits/credits.service';
import { planError } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ShopsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credits: CreditsService,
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
        const allowed = Math.max(1, ...owned.map((m) => PLAN_FEATURES[m.shop.subscription?.plan ?? 'basic'].shops));
        if (owned.length >= allowed) {
          throw planError(`Your plan includes ${allowed} ${allowed === 1 ? 'shop' : 'shops'}. Move to Growth or Pro to open more.`);
        }
        const shop = await tx.shop.create({
          data: {
            name: input.name,
            subdomain: input.subdomain,
            category: input.category,
            defaultLanguage: input.language,
            members: { create: { userId: user.id, role: 'owner' } },
            subscription: {
              create: {
                plan: 'starter',
                status: 'trial',
                periodStart: now,
                periodEnd: new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60_000),
              },
            },
          },
          include: { subscription: true },
        });
        await this.credits.grant(tx, shop.id, 'trial', TRIAL_CREDITS, shop.subscription!.periodEnd);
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
      category: m.shop.category,
      role: m.role,
      plan: m.shop.subscription?.plan ?? null,
      subscriptionStatus: m.shop.subscription?.status ?? null,
      trialEndsAt: m.shop.subscription?.periodEnd ?? null,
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
    const shop = await this.prisma.shop.findUnique({ where: { subdomain: subdomain.toLowerCase() } });
    if (!shop || shop.status !== 'active') throw new NotFoundException({ error: 'shop_not_found' });
    return this.publicView(shop);
  }

  async publicById(id: string) {
    return this.publicView(await this.prisma.shop.findUniqueOrThrow({ where: { id } }));
  }

  private async publicView(shop: Shop) {
    const [home, products, categories, whatsapp] = await Promise.all([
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
    ]);
    const spec = pageSpecSchema.safeParse(home?.publishedVersion?.spec);
    return {
      name: shop.name,
      subdomain: shop.subdomain,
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
    };
  }
}
