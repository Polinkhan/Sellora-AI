import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, type Channel, type ChannelKind, type User } from '@sellora/db';
import {
  BACK_TEXT,
  CAMPAIGN_KINDS,
  CAMPAIGN_TEXT,
  ORDER_MESSAGES,
  ORDER_MESSAGE_TEXT,
  STOP_BUTTON,
  WHATSAPP_RATES,
  campaignTemplate,
  messagesPerOrder,
  templateName,
  facebookSettingsSchema,
  whatsappSettingsSchema,
  type FacebookSettings,
  type ConnectPagesInput,
  type ConnectWhatsappInput,
  type FinishFacebookInput,
  type Language,
  type WhatsappSettings,
} from '@sellora/shared';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { OutsideError } from '../common/outside';
import { decryptJson, encryptJson } from '../common/vault';
import { config } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { PlansService, planError } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { MetaApi, type FacebookPage, type Template } from './meta-api';

type Secrets = { token: string; pin?: string };
type Ticket = { userId: string; pages: FacebookPage[]; until: number };
const STATE_MS = 15 * 60_000;
const DAY = 24 * 60 * 60_000;
const RECONNECT = 'Facebook no longer accepts this connection. Connect it again.';
/** Filled into the sample Meta's reviewers see. */
const EXAMPLES = { ask: ['Nadia', 'Megh Boutique', '#1024', 'Cotton saree', '৳1,450'], confirmed: ['Nadia', '#1024', 'Megh Boutique', '৳1,450'], shipped: ['Nadia', '#1024', 'Megh Boutique', 'Steadfast', '৳1,450', '01700000000'], delivered: ['Nadia', '#1024', 'Megh Boutique'] };

/** Facebook Pages and WhatsApp numbers: connecting, checking and forgetting them. */
@Injectable()
export class ChannelsService {
  private readonly logger = new Logger('Channels');

  constructor(
    private readonly prisma: PrismaService,
    private readonly meta: MetaApi,
    private readonly plans: PlansService,
    jobs: JobsService,
  ) {
    jobs.handle('templates.create', ({ channelId }: { channelId: string }) => this.addTemplates(channelId));
    jobs.every('channels.check', 60 * 60_000, () => this.checkOld());
  }

  /** Off = no Meta app set up on this server yet. */
  get ready() {
    return config().META_PROVIDER !== 'off';
  }

  async list(shopId: string) {
    const [features, channels, orders] = await Promise.all([
      this.plans.features(shopId),
      this.prisma.channel.findMany({ where: { shopId }, include: { templates: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.order.count({ where: { shopId, createdAt: { gt: new Date(Date.now() - 30 * DAY) } } }),
    ]);
    const { META_APP_ID, META_GRAPH_VERSION, META_WHATSAPP_CONFIG_ID } = config();
    const number = channels.find((c) => c.kind === 'whatsapp');
    const settings = number && readSettings(number);
    return {
      ready: this.ready,
      mock: this.meta.mock,
      plan: { facebook: features.facebookPages, whatsapp: features.whatsapp, marketing: features.marketing },
      /** For Meta's own sign-up window. Not secret. */
      signup: { appId: META_APP_ID, version: META_GRAPH_VERSION, configId: META_WHATSAPP_CONFIG_ID },
      pages: channels.filter((c) => c.kind === 'facebook').map((c) => ({ id: c.id, name: c.name, problem: c.problem, settings: readReplies(c) })),
      whatsapp: number
        ? {
            id: number.id,
            name: number.name,
            phone: number.phone,
            problem: number.problem,
            settings: settings!,
            templates: number.templates.map((t) => ({ name: t.name, language: t.language, category: t.category, status: t.status, reason: t.reason })),
          }
        : null,
      ordersLastMonth: orders,
      costPerMonth: settings ? Math.round(orders * messagesPerOrder(settings) * WHATSAPP_RATES.utility * 100) / 100 : null,
    };
  }

  /* Facebook */

  async loginUrl(shopId: string, user: User) {
    await this.requireFacebook(shopId);
    const { marketing } = await this.plans.features(shopId);
    return { url: this.meta.loginUrl(sign({ shopId, userId: user.id, until: Date.now() + STATE_MS }), marketing) };
  }

  /** After Facebook sends the seller back: the Pages they may connect. Tokens stay sealed in the ticket. */
  async finishLogin(shopId: string, user: User, { code, state }: FinishFacebookInput) {
    await this.requireFacebook(shopId);
    const from = readSigned<{ shopId: string; userId: string; until: number }>(state);
    if (!from || from.shopId !== shopId || from.userId !== user.id || from.until < Date.now()) {
      throw new BadRequestException({ error: 'bad_state', message: 'This took too long, or was started in another shop. Try again.' });
    }
    const { userId, pages } = await this.ask(() => this.meta.finishLogin(code));
    const ticket: Ticket = { userId, pages, until: Date.now() + STATE_MS };
    const connected = await this.prisma.channel.findMany({ where: { shopId, kind: 'facebook' }, select: { externalId: true } });
    return {
      ticket: encryptJson(ticket, shopId),
      pages: pages.map((p) => ({ id: p.id, name: p.name, picture: p.picture, connected: connected.some((c) => c.externalId === p.id) })),
    };
  }

  async connectPages(shopId: string, user: User, { ticket, pageIds }: ConnectPagesInput) {
    await this.requireFacebook(shopId);
    let opened: Ticket;
    try {
      opened = decryptJson<Ticket>(ticket, shopId);
    } catch {
      throw new BadRequestException({ error: 'bad_ticket', message: 'Start again from Channels.' });
    }
    if (opened.until < Date.now()) throw new BadRequestException({ error: 'bad_ticket', message: 'This took too long. Start again from Channels.' });
    for (const page of opened.pages.filter((p) => pageIds.includes(p.id))) {
      await this.save(shopId, user, 'facebook', page.id, { name: page.name, metaUserId: opened.userId }, { token: page.token });
    }
    return this.list(shopId);
  }

  private async requireFacebook(shopId: string) {
    if (!this.ready) throw notReady();
    if (!(await this.plans.features(shopId)).facebookPages) throw planError('Publishing to a Facebook Page is part of the Starter plan and larger ones.');
  }

  /** Which automatic answers a Page gives. Meta only tells us about a Page while one of them is on. */
  async updateReplies(shopId: string, id: string, settings: FacebookSettings) {
    if (!(await this.plans.features(shopId)).marketing) throw planError('Automatic replies are part of the Pro plan.');
    const page = await this.prisma.channel.findFirst({ where: { id, shopId, kind: 'facebook' } });
    if (!page) throw new NotFoundException({ error: 'not_connected', message: 'Connect this Page first.' });
    const { token } = this.secrets(page);
    if (settings.comments === 'off' && !settings.bot) await this.meta.leavePage(page.externalId, token).catch(() => undefined);
    else {
      try {
        await this.meta.followPage(page.externalId, token);
      } catch (e) {
        // The Page was connected before Pro, so Facebook hasn't asked for these permissions yet.
        if (e instanceof OutsideError && e.kind === 'auth') throw new BadRequestException({ error: 'more_permissions', message: 'Facebook needs your permission for this. Press "Add or reconnect a Page", allow everything it asks, and try again.' });
        await this.ask(() => Promise.reject(e));
      }
    }
    await this.prisma.channel.update({ where: { id }, data: { settings } });
    return this.list(shopId);
  }

  /* WhatsApp */

  async connectWhatsapp(shopId: string, user: User, { code, phoneNumberId, businessId }: ConnectWhatsappInput) {
    if (!this.ready) throw notReady();
    if ((await this.plans.features(shopId)).whatsapp === 'off') throw planError('WhatsApp messages are part of the Starter plan and larger ones.');
    const other = await this.prisma.channel.findFirst({ where: { shopId, kind: 'whatsapp', externalId: { not: phoneNumberId } } });
    if (other) throw new ConflictException({ error: 'has_number', message: `Disconnect ${other.phone} first. A shop uses one WhatsApp number.` });

    const pin = String(randomInt(100_000, 1_000_000));
    const { token, phone, name } = await this.ask(async () => {
      const token = await this.meta.whatsappToken(code);
      return { token, ...(await this.meta.openNumber(phoneNumberId, businessId, token, pin)) };
    });
    const channel = await this.save(shopId, user, 'whatsapp', phoneNumberId, { name: name || phone, phone, businessId, settings: whatsappSettingsSchema.parse({}) }, { token, pin });
    await this.createTemplates(channel, token);
    return this.list(shopId);
  }

  /** Sends our message texts to Meta for approval. Texts already there are left alone. */
  private async createTemplates(channel: Channel, token: string) {
    const existing = await this.prisma.messageTemplate.findMany({ where: { channelId: channel.id } });
    const theirs = await this.meta.templates(channel.businessId!, token).catch(() => []);
    const campaigns = (await this.plans.features(channel.shopId)).whatsapp === 'campaigns';
    for (const language of ['bn', 'en'] as const) {
      const wanted: Template[] = [
        ...ORDER_MESSAGES.map((m) => ({ name: templateName(m), language, category: 'utility' as const, ...ORDER_MESSAGE_TEXT[m][language], examples: EXAMPLES[m] })),
        ...(campaigns ? CAMPAIGN_KINDS : []).map((k) => ({ name: campaignTemplate(k), language, category: 'marketing' as const, body: CAMPAIGN_TEXT[k][language], buttons: [STOP_BUTTON[language]], examples: ['Nadia', 'Megh Boutique', k === 'new' ? 'Cotton saree, ৳1,450' : k === 'offer' ? '20% off all sarees' : BACK_TEXT[language], 'https://megh-boutique.sellora.ai'] })),
      ];
      for (const template of wanted) {
        const { name, category, body } = template;
        if (existing.some((t) => t.name === name && t.language === language)) continue;
        try {
          const state = theirs.find((t) => t.name === name && t.language === language) ?? (await this.meta.createTemplate(channel.businessId!, token, template));
          await this.prisma.messageTemplate.create({ data: { shopId: channel.shopId, channelId: channel.id, name, language, category, body, status: state.status, reason: state.reason, externalId: state.externalId } });
        } catch (e) {
          // One refused text must not stop the others. The daily check tries again.
          this.logger.warn(`Template ${name} (${language}) for shop ${channel.shopId}: ${e}`);
        }
      }
    }
  }

  /** A shop that moved to Pro after connecting its number still needs the campaign texts. */
  private async addTemplates(channelId: string) {
    const channel = await this.prisma.channel.findUnique({ where: { id: channelId } });
    if (channel && !channel.problem) await this.createTemplates(channel, this.secrets(channel).token);
  }

  async updateWhatsapp(shopId: string, settings: WhatsappSettings) {
    const { count } = await this.prisma.channel.updateMany({ where: { shopId, kind: 'whatsapp' }, data: { settings } });
    if (!count) throw new NotFoundException({ error: 'not_connected', message: 'Connect a WhatsApp number first.' });
    return this.list(shopId);
  }

  async disconnect(shopId: string, user: User, id: string) {
    const channel = await this.prisma.channel.findFirst({ where: { id, shopId } });
    if (!channel) throw new NotFoundException({ error: 'not_connected', message: 'This is not connected any more.' });
    await this.leave(channel, user.id);
    return this.list(shopId);
  }

  /** Before a shop is deleted. */
  async disconnectAll(shopId: string) {
    for (const channel of await this.prisma.channel.findMany({ where: { shopId } })) await this.leave(channel, null);
  }

  private async leave(channel: Channel, actorId: string | null) {
    const { token } = this.secrets(channel);
    // Best effort: our side forgets it either way.
    await (channel.kind === 'facebook' ? this.meta.leavePage(channel.externalId, token) : this.meta.leaveNumber(channel.businessId!, token)).catch(() => undefined);
    await this.forget([channel], actorId);
  }

  /** Meta says someone removed our app or asked for their data to be deleted. */
  async forgetUser(metaUserId: string) {
    const channels = await this.prisma.channel.findMany({ where: { metaUserId } });
    // What buyers wrote to these Pages came from Facebook too.
    await this.prisma.conversation.deleteMany({ where: { kind: 'messenger', messages: { some: { channelId: { in: channels.map((c) => c.id) } } } } });
    await this.forget(channels, null);
  }

  private async forget(channels: Channel[], actorId: string | null) {
    for (const { id, shopId, kind, name } of channels) {
      await this.prisma.$transaction([
        this.prisma.post.updateMany({ where: { channelId: id, status: 'scheduled' }, data: { status: 'draft', scheduledAt: null, problem: `${name} was disconnected, so this post was not published.` } }),
        this.prisma.comment.deleteMany({ where: { post: { channelId: id } } }),
        this.prisma.channel.deleteMany({ where: { id } }),
        this.prisma.auditLog.create({ data: { shopId, actorId, action: 'channel.disconnected', entity: 'channel', entityId: id, data: { kind, name } } }),
      ]);
    }
  }

  private async save(shopId: string, user: User, kind: ChannelKind, externalId: string, data: { name: string; phone?: string; businessId?: string; metaUserId?: string; settings?: WhatsappSettings }, secrets: Secrets) {
    const { settings, ...fresh } = data;
    const credentials = encryptJson(secrets, shopId);
    const mine = await this.prisma.channel.findFirst({ where: { shopId, kind, externalId } });
    try {
      const channel = mine
        ? await this.prisma.channel.update({ where: { id: mine.id }, data: { ...fresh, credentials, problem: null, checkedAt: new Date() } })
        : await this.prisma.channel.create({ data: { shopId, kind, externalId, ...data, credentials } });
      await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'channel.connected', entity: 'channel', entityId: channel.id, data: { kind, name: data.name } } });
      return channel;
    } catch (e) {
      // Row security hides the other shop's row, so the unique index is what finds it.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new ConflictException({ error: 'connected_elsewhere', message: `${data.name} is connected to another Sellora shop. Disconnect it there first.` });
      }
      throw e;
    }
  }

  /* Used by publishing and messages */

  secrets(channel: Channel): Secrets {
    return decryptJson<Secrets>(channel.credentials, channel.shopId);
  }

  /** Notes that Meta stopped accepting a channel's token, so the console can say so. */
  async failed(channel: Pick<Channel, 'id'>, e: unknown) {
    if (e instanceof OutsideError && e.kind === 'auth') await this.prisma.channel.updateMany({ where: { id: channel.id }, data: { problem: RECONNECT } });
  }

  /** Once a day per channel: does the token still work, and did Meta decide on the message texts? */
  async checkOld() {
    if (!this.ready) return;
    const old = await this.prisma.channel.findMany({ where: { checkedAt: { lt: new Date(Date.now() - DAY) } }, take: 200 });
    for (const channel of old) {
      await this.prisma.channel.updateMany({ where: { id: channel.id }, data: { checkedAt: new Date() } });
      const { token } = this.secrets(channel);
      try {
        if (channel.kind === 'facebook') await this.meta.checkPage(channel.externalId, token);
        else {
          await this.meta.checkNumber(channel.externalId, token);
          for (const t of await this.meta.templates(channel.businessId!, token)) await this.templateChanged(t.externalId, t.status, t.reason);
          await this.createTemplates(channel, token);
        }
        if (channel.problem) await this.prisma.channel.updateMany({ where: { id: channel.id }, data: { problem: null } });
      } catch (e) {
        await this.failed(channel, e);
      }
    }
  }

  async templateChanged(externalId: string, status: string, reason: string | null) {
    await this.prisma.messageTemplate.updateMany({ where: { externalId }, data: { status, reason } });
  }

  /** Runs a call the seller is waiting for and turns Meta's refusal into an answer they can read. */
  async ask<T>(run: () => Promise<T>): Promise<T> {
    try {
      return await run();
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      this.logger.warn(`Meta: ${e.message}`);
      throw new BadRequestException({ error: 'meta_refused', message: e.kind === 'unsure' ? "Facebook didn't answer. Try again in a moment." : `Facebook says: ${e.message}` });
    }
  }
}

export const readSettings = (c: Pick<Channel, 'settings'>): WhatsappSettings => whatsappSettingsSchema.catch(whatsappSettingsSchema.parse({})).parse(c.settings);
export const readReplies = (c: Pick<Channel, 'settings'>): FacebookSettings => facebookSettingsSchema.catch(facebookSettingsSchema.parse({})).parse(c.settings);
export const approved = (templates: { name: string; language: Language; status: string }[], name: string, language: Language) => templates.some((t) => t.name === name && t.language === language && t.status === 'approved');

const notReady = () => new ForbiddenException({ error: 'channels_off', message: 'Connecting Facebook and WhatsApp opens soon.' });

const mac = (text: string) => createHmac('sha256', config().SESSION_SECRET).update(`meta-login.${text}`).digest('base64url');
function sign(value: object): string {
  const text = Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${text}.${mac(text)}`;
}
function readSigned<T>(signed: string): T | null {
  const [text, given] = signed.split('.');
  if (!text || !given || !sameText(given, mac(text))) return null;
  return JSON.parse(Buffer.from(text, 'base64url').toString()) as T;
}
export function sameText(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}
