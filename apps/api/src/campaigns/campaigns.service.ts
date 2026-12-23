import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Campaign, type Shop, type User } from '@sellora/db';
import {
  BACK_TEXT,
  CAMPAIGN_GAP_DAYS,
  CAMPAIGN_KINDS,
  MAX_RECIPIENTS,
  MAX_SCHEDULE_DAYS,
  STOP_PAYLOAD,
  campaignMessage,
  campaignTemplate,
  formatTaka,
  inCampaignHours,
  policyProblems,
  type Audience,
  type CampaignKind,
  type CampaignStatus,
  type CampaignView,
  type Campaigns,
  type CreateCampaignInput,
  type Language,
} from '@sellora/shared';
import { randomBytes } from 'node:crypto';
import { SwitchesService } from '../admin/switches.service';
import { lockShop } from '../common/lock';
import { isOpen } from '../common/open';
import { shopUrl } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { approved } from '../meta/channels.service';
import { PlansService, planError } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60_000;
/** Between two messages, so a large campaign doesn't hold up order news. */
const PACE_MS = 150;
type Db = Prisma.TransactionClient | PrismaService;

/** Offers on WhatsApp, only to buyers who asked for them. Sending itself is in MessagesService. */
@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly jobs: JobsService,
    private readonly switches: SwitchesService,
  ) {
    jobs.every('campaigns.sweep', 60_000, () => this.sweep());
  }

  private async inPlan(shopId: string, db: Db = this.prisma) {
    return (await this.plans.features(shopId, db as Prisma.TransactionClient)).whatsapp === 'campaigns';
  }

  private number(shopId: string, db: Db = this.prisma) {
    return db.channel.findFirst({ where: { shopId, kind: 'whatsapp' }, include: { templates: true } });
  }

  async overview(shopId: string): Promise<Campaigns> {
    const [inPlan, channel, shop, wanting, rows] = await Promise.all([
      this.inPlan(shopId),
      this.number(shopId),
      this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } }),
      this.prisma.customer.count({ where: { shopId, offersAt: { not: null }, offersStoppedAt: null } }),
      this.prisma.campaign.findMany({ where: { shopId }, orderBy: { createdAt: 'desc' }, take: 50 }),
    ]);
    const templates = channel?.templates.filter((t) => t.category === 'marketing') ?? [];
    // The number was connected on a smaller plan, or an earlier try failed.
    if (inPlan && channel && !channel.problem && templates.length < CAMPAIGN_KINDS.length * 2) await this.jobs.add('templates.create', { channelId: channel.id });
    return {
      inPlan,
      connected: !!channel,
      problem: channel?.problem ?? null,
      wanting,
      language: shop.defaultLanguage,
      shopName: shop.name,
      approved: CAMPAIGN_KINDS.filter((k) => languageOf(templates, k, shop.defaultLanguage)),
      campaigns: await this.withResults(shop, rows),
    };
  }

  private async withResults(shop: Shop, rows: Campaign[]): Promise<CampaignView[]> {
    const ids = rows.map((r) => r.id);
    const [states, orders, products, stops] = await Promise.all([
      this.prisma.message.groupBy({ by: ['campaignId', 'status'], where: { campaignId: { in: ids } }, _count: true }),
      this.prisma.order.groupBy({ by: ['campaignId'], where: { campaignId: { in: ids }, status: { not: 'cancelled' } }, _count: true, _sum: { total: true } }),
      this.prisma.product.findMany({ where: { shopId: shop.id, id: { in: rows.flatMap((r) => r.productId ?? []) } } }),
      ids.length
        ? this.prisma.$queryRaw<{ id: string; n: number }[]>`
            SELECT m."campaignId" AS id, count(DISTINCT c.id)::int AS n
            FROM messages m JOIN conversations v ON v.id = m."conversationId" JOIN customers c ON c."shopId" = v."shopId" AND c.phone = v.contact
            WHERE m."shopId" = ${shop.id} AND m."campaignId" IN (${Prisma.join(ids)}) AND c."offersStoppedAt" BETWEEN m."createdAt" AND m."createdAt" + interval '7 days'
            GROUP BY 1`
        : [],
    ]);
    return rows.map((r) => {
      const count = (...status: string[]) => states.filter((s) => s.campaignId === r.id && status.includes(s.status)).reduce((n, s) => n + s._count, 0);
      const sold = orders.find((o) => o.campaignId === r.id);
      return {
        id: r.id,
        kind: r.kind as CampaignKind,
        status: r.status as CampaignStatus,
        message: campaignMessage(r.kind as CampaignKind, shop.defaultLanguage, [shop.defaultLanguage === 'bn' ? 'নাদিয়া' : 'Nadia', shop.name, this.about(r, products.find((p) => p.id === r.productId), shop.defaultLanguage), this.link(shop, r, products.find((p) => p.id === r.productId)?.slug)]),
        sendAt: r.sendAt.toISOString(),
        problem: r.problem,
        recipients: r.recipients,
        sent: count('sent', 'delivered', 'read'),
        delivered: count('delivered', 'read'),
        read: count('read'),
        failed: count('failed'),
        visits: r.visits,
        orders: sold?._count ?? 0,
        sales: sold?._sum.total ?? 0,
        stops: stops.find((s) => s.id === r.id)?.n ?? 0,
      };
    });
  }

  private about(c: Pick<Campaign, 'kind' | 'text'>, product: { name: string; price: number } | undefined | null, language: Language): string {
    if (c.kind === 'new') return product ? `${product.name}, ${formatTaka(product.price, language)}` : '';
    return c.text || BACK_TEXT[language];
  }

  private link(shop: Pick<Shop, 'subdomain' | 'host'>, c: Pick<Campaign, 'code'>, slug?: string) {
    return `${shopUrl(shop)}${slug ? `/p/${slug}` : '/'}?utm_source=whatsapp&ref=${c.code}`;
  }

  /** Buyers who asked for offers, ordered for real, aren't blocked and heard nothing from us this week. */
  private wants(shopId: string, a: Audience): Prisma.Sql {
    const since = (days: number) => new Date(Date.now() - days * DAY);
    const group =
      a.who === 'quiet'
        ? Prisma.sql`AND NOT EXISTS (SELECT 1 FROM orders o WHERE o."customerId" = c.id AND o.status <> 'cancelled' AND o."createdAt" >= ${since(a.days)})`
        : a.who === 'product'
          ? Prisma.sql`AND EXISTS (SELECT 1 FROM orders o JOIN order_items i ON i."orderId" = o.id WHERE o."customerId" = c.id AND o.status <> 'cancelled' AND i."productId" = ${a.boughtId})`
          : Prisma.empty;
    return Prisma.sql`
      FROM customers c
      WHERE c."shopId" = ${shopId} AND c."offersAt" IS NOT NULL AND c."offersStoppedAt" IS NULL
        AND EXISTS (SELECT 1 FROM orders o WHERE o."customerId" = c.id AND o.status <> 'cancelled')
        AND NOT EXISTS (SELECT 1 FROM blocklist b WHERE b."shopId" = c."shopId" AND b.kind = 'phone' AND b.value = c.phone)
        AND NOT EXISTS (
          SELECT 1 FROM messages m JOIN conversations v ON v.id = m."conversationId"
          WHERE v."shopId" = c."shopId" AND v.kind = 'whatsapp' AND v.contact = c.phone AND m."campaignId" IS NOT NULL
            -- Meta asks to wait a day after a message it held back.
            AND m."createdAt" >= CASE WHEN m.status = 'failed' THEN ${since(1)} ELSE ${since(CAMPAIGN_GAP_DAYS)} END)
        ${group}`;
  }

  async count(shopId: string, audience: Audience) {
    const [row] = await this.prisma.$queryRaw<{ n: number }[]>`SELECT count(*)::int AS n ${this.wants(shopId, audience)}`;
    return { count: Math.min(row?.n ?? 0, MAX_RECIPIENTS) };
  }

  async create(shopId: string, user: User, input: CreateCampaignInput): Promise<Campaigns> {
    const { requestId, kind, productId, text, audience, at } = input;
    if (await this.prisma.campaign.count({ where: { shopId, requestId } })) return this.overview(shopId);
    if (!(await this.inPlan(shopId))) throw planError('WhatsApp campaigns are part of the Pro plan.');
    const channel = await this.number(shopId);
    if (!channel) throw new BadRequestException({ error: 'not_connected', message: 'Connect your WhatsApp number in Channels first.' });
    if (channel.problem) throw new BadRequestException({ error: 'channel_problem', message: channel.problem });
    const shop = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    if (!languageOf(channel.templates, kind, shop.defaultLanguage)) throw new BadRequestException({ error: 'not_approved', message: "Meta hasn't approved this message yet. It usually takes a few minutes, sometimes a day." });
    for (const id of [productId, audience.who === 'product' ? audience.boughtId : ''].filter(Boolean)) {
      const product = await this.prisma.product.findFirst({ where: { id, shopId } });
      if (!product || (id === productId && product.status !== 'active')) throw new NotFoundException({ error: 'product_not_found', message: 'Choose a product that is on sale.' });
    }
    const [problem] = policyProblems(text);
    if (problem) throw new BadRequestException({ error: 'not_allowed', message: `Change "${problem.quote}": ${problem.why}` });
    const sendAt = at ? new Date(at) : new Date();
    if (at && sendAt.getTime() < Date.now() - 5 * 60_000) throw new BadRequestException({ error: 'bad_time', message: 'Choose a time in the future.' });
    if (sendAt.getTime() > Date.now() + MAX_SCHEDULE_DAYS * DAY) throw new BadRequestException({ error: 'bad_time', message: `Choose a time in the next ${MAX_SCHEDULE_DAYS} days.` });
    if (!inCampaignHours(sendAt) && at) throw new BadRequestException({ error: 'bad_time', message: 'Choose a time between 9 in the morning and 9 in the evening.' });
    if (!(await this.count(shopId, audience)).count) throw new BadRequestException({ error: 'nobody', message: 'Nobody would get this right now. Choose other buyers.' });
    try {
      await this.prisma.campaign.create({
        data: { shopId, requestId, code: newCode(), kind, productId: productId || null, text, audience, sendAt, createdById: user.id },
      });
    } catch (e) {
      if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')) throw e;
    }
    await this.jobs.add('campaigns.sweep', {});
    return this.overview(shopId);
  }

  async cancel(shopId: string, id: string): Promise<Campaigns> {
    await this.prisma.$transaction(async (tx) => {
      await lockShop(tx, shopId);
      const { count } = await tx.campaign.updateMany({ where: { id, shopId, status: { in: ['scheduled', 'sending'] } }, data: { status: 'cancelled' } });
      if (!count) {
        if (await tx.campaign.count({ where: { id, shopId } })) throw new ConflictException({ error: 'finished', message: 'This campaign is finished already.' });
        throw new NotFoundException({ error: 'campaign_not_found', message: 'Campaign not found.' });
      }
      await tx.message.deleteMany({ where: { campaignId: id, status: 'queued' } });
    });
    return this.overview(shopId);
  }

  /** Starts campaigns whose time has come, and closes finished ones. */
  async sweep() {
    if (inCampaignHours(new Date()) && !(await this.switches.isOff('whatsapp'))) {
      const due = await this.prisma.campaign.findMany({ where: { status: 'scheduled', sendAt: { lte: new Date() } }, orderBy: { sendAt: 'asc' }, take: 20 });
      for (const { id, shopId } of due) await this.start(shopId, id);
    }
    await this.prisma.campaign.updateMany({ where: { status: 'sending', messages: { none: { status: { in: ['queued', 'sending'] } } } }, data: { status: 'done' } });
  }

  private async start(shopId: string, id: string) {
    const messages = await this.prisma.$transaction(
      async (tx) => {
        await lockShop(tx, shopId);
        const c = await tx.campaign.findFirst({ where: { id, status: 'scheduled' } });
        if (!c) return [];
        const shop = await tx.shop.findUniqueOrThrow({ where: { id: shopId }, include: { subscription: true } });
        const channel = await this.number(shopId, tx);
        const product = c.productId ? await tx.product.findFirst({ where: { id: c.productId, shopId, status: 'active' } }) : null;
        const kind = c.kind as CampaignKind;
        const language = channel && languageOf(channel.templates, kind, shop.defaultLanguage);
        const problem = !isOpen(shop)
          ? 'Your shop is closed.'
          : !(await this.inPlan(shopId, tx))
            ? 'WhatsApp campaigns are part of the Pro plan.'
            : !channel
              ? 'Your WhatsApp number was disconnected.'
              : (channel.problem ?? (!language ? 'Meta no longer approves this message.' : c.productId && !product ? 'The product is no longer on sale.' : null));
        const people = problem ? [] : await tx.$queryRaw<{ phone: string; name: string }[]>`SELECT c.phone, c.name ${this.wants(shopId, c.audience as Audience)} ORDER BY c."updatedAt" DESC LIMIT ${MAX_RECIPIENTS}`;
        if (problem || !people.length) {
          await tx.campaign.update({ where: { id }, data: { status: 'stopped', problem: problem ?? 'Nobody was left to send this to.' } });
          return [];
        }
        await tx.conversation.createMany({ data: people.map((p) => ({ shopId, kind: 'whatsapp', contact: p.phone, name: p.name })), skipDuplicates: true });
        const open = new Map((await tx.conversation.findMany({ where: { shopId, kind: 'whatsapp', contact: { in: people.map((p) => p.phone) } }, select: { id: true, contact: true } })).map((v) => [v.contact, v.id]));
        const [about, link] = [this.about(c, product, language!), this.link(shop, c, product?.slug)];
        await tx.message.createMany({
          data: people.map((p) => {
            const values = [p.name, shop.name, about, link].map((s) => s.replace(/\s+/g, ' ').trim().slice(0, 300) || '-');
            return {
              shopId,
              conversationId: open.get(p.phone)!,
              channelId: channel!.id,
              campaignId: id,
              outbound: true,
              status: 'queued' as const,
              type: 'template',
              body: campaignMessage(kind, language!, values),
              data: { name: campaignTemplate(kind), language, values, payloads: [STOP_PAYLOAD] },
            };
          }),
        });
        await tx.campaign.update({ where: { id }, data: { status: 'sending', startedAt: new Date(), recipients: people.length } });
        return tx.message.findMany({ where: { campaignId: id }, select: { id: true } });
      },
      { timeout: 60_000 },
    );
    for (const [i, m] of messages.entries()) await this.jobs.add('message.send', { id: m.id }, { delayMs: i * PACE_MS });
  }
}

/** The shop's language if Meta approved the text in it, otherwise the other one. */
const languageOf = (templates: { name: string; language: Language; status: string }[], kind: CampaignKind, wanted: Language): Language | undefined => [wanted, 'bn' as const, 'en' as const].find((l) => approved(templates, campaignTemplate(kind), l));
/** One letter more than a post's code, so the two never mix. */
const newCode = () => randomBytes(6).toString('base64url').replace(/[-_]/g, 'x').toLowerCase();
