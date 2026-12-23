import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, type Channel, type Conversation, type Message, type MessageStatus, type OrderEvent, type User } from '@sellora/db';
import {
  BOT_PAUSE_HOURS,
  COURIER_NAMES,
  ORDER_MESSAGE_TEXT,
  REPLY_WINDOW_MS,
  STOPPED_TEXT,
  STOP_PAYLOAD,
  cashToCollect,
  fillTemplate,
  formatTaka,
  inCampaignHours,
  isStop,
  normalizeBdPhone,
  orderAnswer,
  readOrderAnswer,
  templateName,
  type Language,
  type OrderMessage,
} from '@sellora/shared';
import { SwitchesService } from '../admin/switches.service';
import { OutsideError } from '../common/outside';
import { JobsService } from '../jobs/jobs.service';
import { OrdersService } from '../orders/orders.service';
import { PlansService, planError } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChannelsService, approved, readReplies, readSettings } from './channels.service';
import { MetaApi, MetaError, type TemplateSend } from './meta-api';

const MAX_TRIES = 5;
const HOUR = 60 * 60_000;
/** Meta's number for "this person doesn't want marketing from you". */
const STOPPED_AT_META = 131050;
/** WhatsApp gives whole seconds, so quick messages share a time. Ids are made in order. */
const NEWEST = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
const RANK: Record<MessageStatus, number> = { received: 0, queued: 0, sending: 1, failed: 1, sent: 2, delivered: 3, read: 4 };
/** Meta's error numbers, in words for a seller. */
const ERRORS: Record<number, string> = {
  131026: "This number isn't on WhatsApp.",
  131047: 'More than 24 hours passed since the buyer wrote, so WhatsApp no longer delivers free text.',
  131042: 'WhatsApp has no payment method for your account. Add one in WhatsApp Manager.',
  131049: 'WhatsApp held this message back to limit marketing.',
  131050: 'This buyer stopped marketing messages.',
  // Messenger
  10: 'More than 24 hours passed since the buyer wrote, so Messenger no longer delivers this.',
  551: "This person can't get messages right now.",
};

type Inbound = { from: string; name: string; id: string; at: Date; type: string; body: string; data: Prisma.InputJsonObject | null; payload: string | null };

/** WhatsApp messages: order updates, the buyer's answers, and the shared inbox. */
@Injectable()
export class MessagesService {
  private readonly logger = new Logger('Messages');

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly channels: ChannelsService,
    private readonly plans: PlansService,
    private readonly meta: MetaApi,
    private readonly jobs: JobsService,
    private readonly switches: SwitchesService,
  ) {
    jobs.handle('orders.changed', () => this.tellBuyers());
    jobs.handle('message.send', ({ id }: { id: string }) => this.send(id));
    jobs.every('messages.sweep', 60_000, () => this.sweep());
  }

  /* Order updates. Order events are the list of what buyers still have to be told. */

  async tellBuyers() {
    // An old event would only confuse: "on its way" for a parcel that arrived yesterday.
    await this.prisma.orderEvent.updateMany({ where: { handledAt: null, createdAt: { lt: new Date(Date.now() - 6 * HOUR) } }, data: { handledAt: new Date() } });
    if (await this.switches.isOff('whatsapp')) return;
    const events = await this.prisma.orderEvent.findMany({ where: { handledAt: null }, orderBy: { createdAt: 'asc' }, take: 200 });
    for (const event of events) {
      const messageId = await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.orderEvent.updateMany({ where: { id: event.id, handledAt: null }, data: { handledAt: new Date() } });
        return count ? this.queueFor(tx, event) : null;
      });
      if (messageId) await this.jobs.add('message.send', { id: messageId });
    }
  }

  private async queueFor(tx: Prisma.TransactionClient, event: OrderEvent): Promise<string | null> {
    const { shopId, orderId, status } = event;
    const kind = status === 'new' ? 'ask' : status === 'confirmed' || status === 'shipped' || status === 'delivered' ? status : null;
    if (!kind) return null;
    const channel = await tx.channel.findFirst({ where: { shopId, kind: 'whatsapp', problem: null }, include: { templates: true } });
    if (!channel || (await this.plans.features(shopId, tx)).whatsapp === 'off') return null;
    const settings = readSettings(channel);
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { status: true, source: true, riskLevel: true, phoneVerified: true } });
    // The order moved on since: only the latest news counts.
    if (order.status !== status) return null;
    if (kind === 'ask') {
      // The seller has just spoken to the buyer of a manual order.
      const wanted = settings.ask === 'all' || (settings.ask === 'risky' && order.riskLevel !== 'low');
      if (order.source === 'manual' || order.phoneVerified || !wanted) return null;
    } else if (!settings[kind]) return null;
    return this.queueOrderMessage(tx, channel, orderId, kind, null);
  }

  /** Writes the message down. Null when Meta hasn't approved its text yet. */
  private async queueOrderMessage(tx: Prisma.TransactionClient, channel: Channel & { templates: { name: string; language: Language; status: string }[] }, orderId: string, kind: OrderMessage, sentById: string | null): Promise<string | null> {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true, shop: true, shipments: { orderBy: { createdAt: 'desc' }, take: 1 } } });
    const { shop, shopId } = order;
    const name = templateName(kind);
    const language = [shop.defaultLanguage, 'bn' as const, 'en' as const].find((l) => approved(channel.templates, name, l));
    if (!language) return null;
    const first = order.items[0]!;
    const more = order.items.length - 1;
    const items = `${first.name}${first.variantName ? ` (${first.variantName})` : ''}${more ? (language === 'bn' ? ` এবং আরও ${new Intl.NumberFormat('bn-BD').format(more)}টি` : ` and ${more} more`) : ''}`;
    const number = `#${order.number}`;
    const cash = formatTaka(cashToCollect(order), language);
    const shipment = order.shipments[0];
    const courier = shipment ? (shipment.courierName ?? COURIER_NAMES[shipment.provider]) : language === 'bn' ? 'আমাদের ডেলিভারি' : 'our delivery';
    const values = {
      ask: [order.name, shop.name, number, items, cash],
      confirmed: [order.name, number, shop.name, cash],
      shipped: [order.name, number, shop.name, courier, cash, shop.contactPhone ?? channel.phone ?? ''],
      delivered: [order.name, number, shop.name],
    }[kind].map(oneLine);
    const template: TemplateSend = { name, language, values, ...(kind === 'ask' ? { payloads: [orderAnswer('confirm', orderId), orderAnswer('cancel', orderId)] } : {}) };
    const conversation = await this.conversation(tx, shopId, order.phone, order.name);
    const message = await tx.message.create({
      data: {
        shopId,
        conversationId: conversation.id,
        channelId: channel.id,
        outbound: true,
        status: 'queued',
        type: 'template',
        body: fillTemplate(ORDER_MESSAGE_TEXT[kind][language].body, values),
        data: template as unknown as Prisma.InputJsonObject,
        orderId,
        sentById,
      },
    });
    await tx.conversation.update({ where: { id: conversation.id }, data: { lastMessageAt: new Date() } });
    return message.id;
  }

  /** The seller asks a buyer to confirm, from the order page. */
  async askToConfirm(shopId: string, user: User, orderId: string) {
    const order = await this.prisma.order.findFirst({ where: { id: orderId, shopId } });
    if (!order) throw new NotFoundException({ error: 'order_not_found', message: 'Order not found.' });
    if (order.status !== 'new') throw new ConflictException({ error: 'already_confirmed', message: 'This order is confirmed already.' });
    const channel = await this.number(shopId);
    const waiting = await this.prisma.message.count({ where: { orderId, outbound: true, createdAt: { gt: new Date(Date.now() - HOUR) }, status: { not: 'failed' } } });
    if (waiting) throw new ConflictException({ error: 'asked', message: 'You asked this buyer less than an hour ago.' });
    const id = await this.prisma.$transaction((tx) => this.queueOrderMessage(tx, channel, orderId, 'ask', user.id));
    if (!id) throw new BadRequestException({ error: 'not_approved', message: "Meta hasn't approved this message yet. It usually takes a few minutes, sometimes a day." });
    await this.jobs.add('message.send', { id });
    return this.forOrder(shopId, orderId);
  }

  async forOrder(shopId: string, orderId: string) {
    const [connected, messages] = await Promise.all([
      this.prisma.channel.count({ where: { shopId, kind: 'whatsapp' } }),
      this.prisma.message.findMany({ where: { shopId, orderId }, orderBy: { createdAt: 'asc' } }),
    ]);
    return { connected: connected > 0, messages: messages.map(messageView) };
  }

  private async number(shopId: string) {
    if ((await this.plans.features(shopId)).whatsapp === 'off') throw planError('WhatsApp messages are part of the Starter plan and larger ones.');
    const channel = await this.prisma.channel.findFirst({ where: { shopId, kind: 'whatsapp' }, include: { templates: true } });
    if (!channel) throw new BadRequestException({ error: 'not_connected', message: 'Connect your WhatsApp number in Channels first.' });
    if (channel.problem) throw new BadRequestException({ error: 'channel_problem', message: channel.problem });
    return channel;
  }

  conversation(tx: Prisma.TransactionClient, shopId: string, contact: string, name: string, kind = 'whatsapp'): Promise<Conversation> {
    return tx.conversation.upsert({ where: { shopId_kind_contact: { shopId, kind, contact } }, create: { shopId, kind, contact, name }, update: name ? { name } : {} });
  }

  /* Sending */

  async send(id: string) {
    const kind = (await this.prisma.message.findUnique({ where: { id }, select: { conversation: { select: { kind: true } } } }))?.conversation.kind;
    if (!kind || (kind === 'whatsapp' && (await this.switches.isOff('whatsapp')))) return;
    const app = kind === 'whatsapp' ? 'WhatsApp' : 'Facebook';
    const { count } = await this.prisma.message.updateMany({ where: { id, status: 'queued' }, data: { status: 'sending', attempts: { increment: 1 } } });
    if (!count) return;
    const message = await this.prisma.message.findUniqueOrThrow({ where: { id }, include: { conversation: true } });
    const channel = message.channelId ? await this.prisma.channel.findUnique({ where: { id: message.channelId } }) : null;
    // Offers wait for the day, and for nothing else: a stop or a cancelled campaign ends them.
    if (message.campaignId) {
      if (!inCampaignHours(new Date())) return void (await this.prisma.message.updateMany({ where: { id, status: 'sending' }, data: { status: 'queued' } }));
      const wants = await this.prisma.customer.count({ where: { shopId: message.shopId, phone: message.conversation.contact, offersAt: { not: null }, offersStoppedAt: null } });
      if (!wants) return this.failed(id, 'This buyer stopped marketing messages.');
      if (channel?.problem) return this.failed(id, channel.problem);
    }
    if (!channel) return this.failed(id, kind === 'whatsapp' ? 'The WhatsApp number was disconnected.' : 'The Page was disconnected.');
    const { token } = this.channels.secrets(channel);
    const to = message.conversation.contact;
    try {
      const externalId = kind === 'messenger' ? await this.meta.sendMessenger(channel.externalId, token, to, message.body) : message.type === 'template' ? await this.meta.sendTemplate(channel.externalId, token, to, message.data as unknown as TemplateSend) : await this.meta.sendText(channel.externalId, token, to, message.body);
      await this.prisma.message.updateMany({ where: { id, status: 'sending' }, data: { status: 'sent', externalId } });
    } catch (e) {
      await this.channels.failed(channel, e);
      if (e instanceof MetaError && e.busy && message.attempts < MAX_TRIES) {
        await this.prisma.message.updateMany({ where: { id, status: 'sending' }, data: { status: 'queued' } });
        return this.jobs.add('message.send', { id }, { delayMs: message.attempts * 20_000 });
      }
      if (!(e instanceof OutsideError)) this.logger.error(`Message ${id}: ${e}`);
      if (e instanceof MetaError && e.code === STOPPED_AT_META) await this.stopOffers(message.shopId, message.conversation.contact);
      const known = e instanceof MetaError && e.code ? ERRORS[e.code] : undefined;
      // Without an answer it may have arrived. Sending it again could annoy the buyer.
      await this.failed(id, known ?? (e instanceof OutsideError && e.kind !== 'unsure' ? e.message : `${app} didn't answer, so this may not have arrived.`));
    }
  }

  private async failed(id: string, error: string) {
    await this.prisma.message.updateMany({ where: { id, status: 'sending' }, data: { status: 'failed', error } });
  }

  async sweep() {
    if (await this.prisma.orderEvent.count({ where: { handledAt: null } })) await this.tellBuyers();
    const old = new Date(Date.now() - 3 * 60_000);
    const waiting = await this.prisma.message.findMany({ where: { status: 'queued', updatedAt: { lt: old }, ...(inCampaignHours(new Date()) ? {} : { campaignId: null }) }, select: { id: true }, orderBy: { campaignId: { sort: 'asc', nulls: 'first' } }, take: 100 });
    for (const { id } of waiting) await this.jobs.add('message.send', { id });
    await this.prisma.message.updateMany({ where: { status: 'sending', updatedAt: { lt: old } }, data: { status: 'failed', error: "There was no answer, so this may not have arrived." } });
  }

  /* What Meta tells us */

  async statusChanged(externalId: string, status: string, code: number | null) {
    const next = ({ sent: 'sent', delivered: 'delivered', read: 'read', failed: 'failed' } as Record<string, MessageStatus>)[status];
    if (!next) return;
    const message = await this.prisma.message.findUnique({ where: { externalId }, include: { conversation: true } });
    if (message && code === STOPPED_AT_META) await this.stopOffers(message.shopId, message.conversation.contact);
    // Events can arrive out of order, and "read" must not go back to "delivered".
    if (!message || (next !== 'failed' && RANK[next] <= RANK[message.status])) return;
    await this.prisma.message.update({ where: { id: message.id }, data: { status: next, error: next === 'failed' ? (ERRORS[code ?? 0] ?? "WhatsApp couldn't deliver this.") : null } });
  }

  async received(phoneNumberId: string, inbound: Inbound) {
    const channel = await this.prisma.channel.findUnique({ where: { kind_externalId: { kind: 'whatsapp', externalId: phoneNumberId } }, include: { shop: true } });
    if (!channel) return;
    const { shop, shopId } = channel;
    const contact = normalizeBdPhone(inbound.from) ?? inbound.from;
    const answer = inbound.payload ? readOrderAnswer(inbound.payload) : null;
    const saved = await this.prisma.$transaction(async (tx) => {
      const { id, lastInboundAt } = await this.conversation(tx, shopId, contact, inbound.name);
      const { count } = await tx.message.createMany({
        data: [{ shopId, conversationId: id, channelId: channel.id, outbound: false, status: 'received', type: inbound.type, body: inbound.body, data: inbound.data ?? undefined, externalId: inbound.id, orderId: null, createdAt: inbound.at }],
        skipDuplicates: true,
      });
      if (!count) return null;
      await tx.conversation.update({ where: { id }, data: { lastInboundAt: inbound.at, lastMessageAt: inbound.at, ...(answer ? {} : { unread: { increment: 1 } }) } });
      return { id, before: lastInboundAt };
    });
    if (!saved) return;

    const bn = shop.defaultLanguage === 'bn';
    if ((inbound.payload === STOP_PAYLOAD || isStop(inbound.body)) && (await this.stopOffers(shopId, contact))) {
      await this.prisma.conversation.update({ where: { id: saved.id }, data: { unread: 0 } });
      return this.sendText(channel, saved.id, STOPPED_TEXT[shop.defaultLanguage], null);
    }
    if (answer) {
      const result = await this.orders.answered(shopId, answer.orderId, contact, answer.answer === 'confirm' ? 'confirmed' : 'cancelled');
      if (result) {
        await this.prisma.message.updateMany({ where: { externalId: inbound.id }, data: { orderId: answer.orderId } });
        const text = {
          confirmed: bn ? `ধন্যবাদ। আপনার অর্ডার #${result.number} নিশ্চিত হয়েছে।` : `Thank you. Your order #${result.number} is confirmed.`,
          cancelled: bn ? `আপনার অর্ডার #${result.number} বাতিল করা হয়েছে।` : `Your order #${result.number} is cancelled.`,
          late: bn ? `আপনার অর্ডার #${result.number} ইতিমধ্যে এগিয়ে গেছে। পরিবর্তন করতে দোকানে কল করুন${shop.contactPhone ? `: ${shop.contactPhone}` : ''}।` : `Your order #${result.number} has already moved on. To change it, call the shop${shop.contactPhone ? `: ${shop.contactPhone}` : ''}.`,
        }[result.outcome];
        await this.sendText(channel, saved.id, text, null, answer.orderId);
      }
      return;
    }
    // Without the inbox nobody reads this number, so say where the buyer can reach the shop. Once a day.
    const quiet = !saved.before || saved.before.getTime() < Date.now() - REPLY_WINDOW_MS;
    if (quiet && shop.contactPhone && (await this.plans.features(shopId)).whatsapp === 'notifications') {
      await this.sendText(channel, saved.id, bn ? `এই নম্বর থেকে শুধু অর্ডারের খবর পাঠানো হয়। কথা বলতে কল করুন: ${shop.contactPhone}` : `This number only sends order updates. To talk to us, call ${shop.contactPhone}.`, null);
    }
  }

  /** True when they did get offers until now. */
  private async stopOffers(shopId: string, phone: string): Promise<boolean> {
    const { count } = await this.prisma.customer.updateMany({ where: { shopId, phone, offersAt: { not: null }, offersStoppedAt: null }, data: { offersStoppedAt: new Date() } });
    return count > 0;
  }

  async sendText(channel: Pick<Channel, 'id' | 'shopId'>, conversationId: string, body: string, sentById: string | null, orderId: string | null = null) {
    const { id } = await this.prisma.message.create({ data: { shopId: channel.shopId, conversationId, channelId: channel.id, outbound: true, status: 'queued', body, sentById, orderId } });
    await this.prisma.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: new Date() } });
    await this.jobs.add('message.send', { id });
  }

  /* The inbox */

  async inbox(shopId: string) {
    const { whatsapp } = await this.plans.features(shopId);
    const channels = await this.prisma.channel.findMany({ where: { shopId } });
    const connected = channels.some((c) => c.kind === 'whatsapp' || readReplies(c).bot);
    if (whatsapp !== 'inbox' && whatsapp !== 'campaigns') return { inPlan: false, connected, comments: 0, conversations: [] };
    const comments = await this.prisma.comment.count({ where: { shopId, status: { in: ['waiting', 'failed'] } } });
    const conversations = await this.prisma.conversation.findMany({
      // Buyers who only got a campaign haven't said anything yet.
      where: { shopId, messages: { some: { campaignId: null } } },
      include: { messages: { orderBy: NEWEST, take: 1 } },
      orderBy: { lastMessageAt: 'desc' },
      take: 100,
    });
    return {
      inPlan: true,
      connected,
      comments,
      conversations: conversations.map((c) => ({ ...conversationView(c, channels), last: c.messages[0] ? messageView(c.messages[0]) : null })),
    };
  }

  async unread(shopId: string) {
    return { unread: await this.prisma.conversation.count({ where: { shopId, unread: { gt: 0 } } }) };
  }

  async thread(shopId: string, id: string) {
    const c = await this.open(shopId, id);
    const [channels, messages, orders] = await Promise.all([
      this.prisma.channel.findMany({ where: { shopId, kind: 'facebook' } }),
      this.prisma.message.findMany({ where: { conversationId: id }, orderBy: NEWEST, take: 100 }),
      this.prisma.order.findMany({ where: { shopId, phone: c.contact }, orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, number: true, status: true, total: true, createdAt: true } }),
    ]);
    return { ...conversationView(c, channels), messages: messages.reverse().map(messageView), orders };
  }

  async markRead(shopId: string, id: string) {
    const c = await this.open(shopId, id);
    if (!c.unread) return { ok: true };
    await this.prisma.conversation.update({ where: { id }, data: { unread: 0 } });
    // Blue ticks for the buyer. Nothing depends on it.
    const last = await this.prisma.message.findFirst({ where: { conversationId: id, outbound: false }, orderBy: NEWEST });
    const channel = last?.channelId ? await this.prisma.channel.findUnique({ where: { id: last.channelId } }) : null;
    if (last?.externalId && channel?.kind === 'whatsapp') void this.meta.markRead(channel.externalId, this.channels.secrets(channel).token, last.externalId).catch(() => undefined);
    return { ok: true };
  }

  async reply(shopId: string, user: User, id: string, text: string) {
    const c = await this.open(shopId, id);
    if (c.kind === 'messenger') {
      const page = await this.pageOf(c);
      if (!canReply(c)) throw new BadRequestException({ error: 'window_closed', message: 'Messenger allows answers for 24 hours after the buyer last wrote.' });
      // A person took over, so the bot steps back.
      await this.prisma.conversation.update({ where: { id }, data: { botOffUntil: new Date(Date.now() + BOT_PAUSE_HOURS * HOUR), needsPerson: false } });
      await this.sendText(page, id, text, user.id);
      return this.thread(shopId, id);
    }
    const channel = await this.number(shopId);
    if (!canReply(c)) throw new BadRequestException({ error: 'window_closed', message: 'WhatsApp allows free text for 24 hours after the buyer last wrote. Call them instead.' });
    await this.sendText(channel, id, text, user.id);
    return this.thread(shopId, id);
  }

  /** The Page this person wrote to. Their id only works there. */
  private async pageOf(c: Conversation): Promise<Channel> {
    const last = await this.prisma.message.findFirst({ where: { conversationId: c.id, channelId: { not: null } }, orderBy: NEWEST });
    const page = await this.prisma.channel.findFirst({ where: { id: last?.channelId ?? '', shopId: c.shopId } });
    if (!page) throw new BadRequestException({ error: 'not_connected', message: 'This Page is no longer connected. Connect it in Channels first.' });
    if (page.problem) throw new BadRequestException({ error: 'channel_problem', message: page.problem });
    return page;
  }

  /** Staff take over a Messenger conversation, or hand it back to the automatic answers. */
  async switchBot(shopId: string, id: string, on: boolean) {
    const c = await this.open(shopId, id);
    if (c.kind !== 'messenger') throw new BadRequestException({ error: 'no_bot', message: 'Automatic answers work in Messenger only.' });
    await this.prisma.conversation.update({ where: { id }, data: on ? { botOffUntil: null, needsPerson: false } : { botOffUntil: new Date('2100-01-01') } });
    return this.thread(shopId, id);
  }

  async file(shopId: string, messageId: string) {
    const message = await this.prisma.message.findFirst({ where: { id: messageId, shopId, outbound: false } });
    const { mediaId, url } = (message?.data ?? {}) as { mediaId?: string; url?: string };
    if (url) return this.channels.ask(() => this.meta.attachment(url));
    const channel = message?.channelId ? await this.prisma.channel.findFirst({ where: { id: message.channelId, shopId } }) : null;
    if (!mediaId || !channel) throw new NotFoundException({ error: 'file_not_found', message: 'This file is no longer available.' });
    return this.channels.ask(() => this.meta.media(mediaId, this.channels.secrets(channel).token));
  }

  private async open(shopId: string, id: string) {
    const { whatsapp } = await this.plans.features(shopId);
    if (whatsapp !== 'inbox' && whatsapp !== 'campaigns') throw planError('The shared inbox is part of the Growth plan and larger ones.');
    const c = await this.prisma.conversation.findFirst({ where: { id, shopId } });
    if (!c) throw new NotFoundException({ error: 'conversation_not_found', message: 'Conversation not found.' });
    return c;
  }
}

const canReply = (c: Conversation) => !!c.lastInboundAt && c.lastInboundAt.getTime() > Date.now() - REPLY_WINDOW_MS;

const conversationView = (c: Conversation, channels: Channel[]) => ({
  /** Null where nothing answers by itself. */
  bot: c.kind === 'messenger' && channels.some((x) => x.kind === 'facebook' && readReplies(x).bot) ? (c.botOffUntil && c.botOffUntil > new Date() ? 'paused' : 'on') : null,
  needsPerson: c.needsPerson,
  id: c.id, kind: c.kind, contact: c.contact, name: c.name, unread: c.unread, canReply: canReply(c), lastMessageAt: c.lastMessageAt });

const messageView = (m: Message) => ({
  id: m.id,
  outbound: m.outbound,
  automatic: m.outbound && !m.sentById && !(m.data as { byHand?: boolean } | null)?.byHand,
  status: m.status,
  type: m.type,
  body: m.body,
  file: !m.outbound && !!((m.data as { mediaId?: string; url?: string } | null)?.mediaId ?? (m.data as { url?: string } | null)?.url),
  orderId: m.orderId,
  error: m.error,
  createdAt: m.createdAt,
});

/** Meta refuses values with line breaks or many spaces. */
const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 200) || '-';
