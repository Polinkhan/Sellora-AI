import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Channel, Prisma } from '@sellora/db';
import {
  BOT_CREDITS,
  BOT_MAX_PER_DAY,
  BOT_PAUSE_HOURS,
  BOT_WORDS,
  MESSENGER_REF,
  asksForPerson,
  commentAnswer,
  commentIntent,
  formatTaka,
  policyProblems,
  wantsAnswer,
  wrongPrices,
  type Language,
  type PostComment,
} from '@sellora/shared';
import { SwitchesService } from '../admin/switches.service';
import { AiService } from '../ai/ai.service';
import { AiError } from '../ai/model';
import { Writer, type BotFacts } from '../ai/writer';
import { isOpen } from '../common/open';
import { OutsideError } from '../common/outside';
import { config, shopUrl } from '../config';
import { CreditsService, type PaidFrom } from '../credits/credits.service';
import { JobsService } from '../jobs/jobs.service';
import { PlansService, planError } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChannelsService, readReplies } from './channels.service';
import { MessagesService } from './messages.service';
import { MetaApi, OURS } from './meta-api';

const HOUR = 60 * 60_000;
/** Buyers often write three short messages in a row. One answer covers them. */
const WAIT_MS = 5000;
/** Automatic answers to one person under one post, so two bots can't talk to each other for ever. */
const MAX_PER_PERSON = 3;
const MAX_PRODUCTS = 60;
const NEWEST = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];

export type FeedValue = { item?: string; verb?: string; comment_id?: string; post_id?: string; parent_id?: string; from?: { id: string; name?: string }; created_time?: number };
export type MessengerEvent = {
  sender?: { id: string };
  recipient?: { id: string };
  timestamp?: number;
  message?: { mid: string; text?: string; is_echo?: boolean; metadata?: string; attachments?: { type: string; payload?: { url?: string; sticker_id?: number } }[] };
  postback?: { mid?: string; title?: string };
};

const SELLABLE = { variants: { orderBy: { position: 'asc' as const } } };
type Sellable = Prisma.ProductGetPayload<{ include: typeof SELLABLE }>;
type PageChannel = Prisma.ChannelGetPayload<{ include: { shop: { include: { subscription: true } } } }>;

/** Answers by itself under posts (fixed rules, free) and in Messenger (AI, one credit an answer). */
@Injectable()
export class RepliesService {
  private readonly logger = new Logger('Replies');

  constructor(
    private readonly prisma: PrismaService,
    private readonly channels: ChannelsService,
    private readonly messages: MessagesService,
    private readonly plans: PlansService,
    private readonly credits: CreditsService,
    private readonly ai: AiService,
    private readonly writer: Writer,
    private readonly meta: MetaApi,
    private readonly jobs: JobsService,
    private readonly switches: SwitchesService,
  ) {
    jobs.handle('bot.answer', ({ messageId }: { messageId: string }) => this.answer(messageId), 'ai');
  }

  private page(externalId: string): Promise<PageChannel | null> {
    return this.prisma.channel.findUnique({ where: { kind_externalId: { kind: 'facebook', externalId } }, include: { shop: { include: { subscription: true } } } });
  }

  /** Whether anything may be answered by itself right now. */
  private async mayAnswer(page: PageChannel) {
    return isOpen(page.shop) && !page.problem && !(await this.switches.isOff('replies')) && (await this.plans.features(page.shopId)).marketing;
  }

  /* Comments */

  async comment(pageId: string, v: FeedValue & { message?: string; messages?: unknown }) {
    if (v.item !== 'comment' || !v.comment_id) return;
    if (v.verb === 'remove') {
      await this.prisma.comment.deleteMany({ where: { externalId: v.comment_id } });
      return;
    }
    const page = await this.page(pageId);
    if (!page || !v.from) return;
    if (v.from.id === pageId) {
      // The shop answered on Facebook itself.
      if (v.parent_id) await this.prisma.comment.updateMany({ where: { shopId: page.shopId, externalId: v.parent_id, status: { in: ['waiting', 'failed'] } }, data: { status: 'answered' } });
      return;
    }
    const text = v.message ?? '';
    if (v.verb === 'edited') {
      await this.prisma.comment.updateMany({ where: { shopId: page.shopId, externalId: v.comment_id }, data: { text } });
      return;
    }
    const { comments: where } = readReplies(page);
    if (v.verb !== 'add' || where === 'off' || !text.trim()) return;
    // Only under posts made here: those are about one product, so the answer can be right.
    const post = await this.prisma.post.findFirst({ where: { shopId: page.shopId, externalId: v.post_id ?? '' }, include: { product: { include: SELLABLE } } });
    if (!post) return;

    const recent = !v.created_time || v.created_time * 1000 > Date.now() - 24 * HOUR;
    const already = await this.prisma.comment.count({ where: { postId: post.id, fromId: v.from.id, status: 'answered' } });
    const intent = commentIntent(text);
    const product = post.product?.status === 'active' ? post.product : null;
    const answerable = intent && product && recent && already < MAX_PER_PERSON && (await this.mayAnswer(page));
    const { count } = await this.prisma.comment.createMany({
      data: [{ shopId: page.shopId, postId: post.id, externalId: v.comment_id, fromId: v.from.id, name: v.from.name ?? '', text: text.slice(0, 2000), status: intent || wantsAnswer(text) ? 'waiting' : 'seen' }],
      skipDuplicates: true,
    });
    // Without a row of our own this is the same event again. It stays "waiting" if we stop halfway, so nobody is answered twice.
    if (!count || !answerable) return;

    const { shop } = page;
    const language: Language = /[\u0980-\u09ff]/.test(text) ? 'bn' : shop.defaultLanguage;
    const about = { product: product.name, ...priceOf(product), soldOut: soldOut(product), inside: shop.deliveryInside, outside: shop.deliveryOutside, freeFrom: shop.freeDeliveryMin, link: `${shopUrl(shop)}/p/${product.slug}?ref=${post.code}` };
    const { token } = this.channels.secrets(page);
    const commentId = v.comment_id;
    const name = v.from.name ?? '';
    const ways = [
      where !== 'public' &&
        (async () => {
          const words = commentAnswer(intent, about, language, already, true);
          const sent = await this.meta.answerPrivately(pageId, token, commentId, words);
          if (sent.personId) await this.keepPrivate(page, sent, name, words);
        }),
      where !== 'private' && (() => this.meta.answerComment(commentId, token, commentAnswer(intent, about, language, seedOf(commentId)))),
    ];
    let answered = false;
    for (const way of ways) {
      if (!way) continue;
      try {
        await way();
        answered = true;
      } catch (e) {
        // Some people can't be written to in private. The public answer still goes out.
        await this.channels.failed(page, e);
        this.logger.warn(`Comment ${commentId}: ${e}`);
      }
    }
    await this.prisma.comment.updateMany({ where: { externalId: v.comment_id }, data: { status: answered ? 'answered' : 'failed' } });
  }

  /** What we wrote in private shows in the inbox, so staff know what the buyer read. */
  private async keepPrivate(page: Channel, sent: { id: string; personId: string }, name: string, body: string) {
    await this.prisma.$transaction(async (tx) => {
      const { id } = await this.messages.conversation(tx, page.shopId, sent.personId, name, 'messenger');
      await tx.message.create({ data: { shopId: page.shopId, conversationId: id, channelId: page.id, outbound: true, status: 'sent', body, externalId: sent.id } });
      await tx.conversation.update({ where: { id }, data: { lastMessageAt: new Date() } });
    });
  }

  /** Comments of the last weeks, those that need a person first. */
  async comments(shopId: string): Promise<{ inPlan: boolean; comments: PostComment[] }> {
    if (!(await this.plans.features(shopId)).marketing) return { inPlan: false, comments: [] };
    const find = (where: Prisma.CommentWhereInput, take: number) => this.prisma.comment.findMany({ where: { shopId, ...where }, include: { post: { include: { product: { select: { name: true } } } } }, orderBy: { createdAt: 'desc' }, take });
    const open = await find({ status: { in: ['waiting', 'failed'] } }, 100);
    const rest = await find({ status: 'answered' }, 30);
    return {
      inPlan: true,
      comments: [...open, ...rest].map((c) => ({
        id: c.id,
        name: c.name,
        text: c.text,
        post: c.post.product?.name ?? c.post.caption.slice(0, 60),
        status: c.status as PostComment['status'],
        url: `https://www.facebook.com/${encodeURIComponent(c.externalId)}`,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  private async mine(shopId: string, id: string) {
    const comment = await this.prisma.comment.findFirst({ where: { id, shopId }, include: { post: { include: { channel: true } } } });
    if (!comment) throw new NotFoundException({ error: 'comment_not_found', message: 'This comment is gone.' });
    return comment;
  }

  async answerByHand(shopId: string, id: string, text: string) {
    if (!(await this.plans.features(shopId)).marketing) throw planError('Answering comments here is part of the Pro plan.');
    const { externalId, post } = await this.mine(shopId, id);
    const { channel } = post;
    if (!channel) throw new NotFoundException({ error: 'not_connected', message: 'This Page is no longer connected. Connect it in Channels first.' });
    await this.channels.ask(() => this.meta.answerComment(externalId, this.channels.secrets(channel).token, text));
    await this.prisma.comment.update({ where: { id }, data: { status: 'answered' } });
    return this.comments(shopId);
  }

  async done(shopId: string, id: string) {
    await this.mine(shopId, id);
    await this.prisma.comment.update({ where: { id }, data: { status: 'seen' } });
    return this.comments(shopId);
  }

  /* Messenger */

  async message(pageId: string, e: MessengerEvent) {
    const person = e.message?.is_echo ? e.recipient?.id : e.sender?.id;
    const mid = e.message?.mid ?? e.postback?.mid;
    if (!person || !mid || person === pageId || e.message?.metadata === OURS) return;
    const page = await this.page(pageId);
    // Without the bot nobody expects these messages here: they stay in Meta's own inbox.
    if (!page || !readReplies(page).bot) return;
    const { shopId } = page;
    const file = e.message?.attachments?.[0];
    const type = !file ? 'text' : file.payload?.sticker_id ? 'sticker' : (({ image: 'image', audio: 'audio', video: 'video', file: 'document' } as Record<string, string>)[file.type] ?? 'other');
    const at = new Date(e.timestamp ?? Date.now());
    const echo = !!e.message?.is_echo;
    const known = await this.prisma.conversation.findUnique({ where: { shopId_kind_contact: { shopId, kind: 'messenger', contact: person } }, select: { name: true } });
    const name = known?.name || (await this.meta.personName(person, this.channels.secrets(page).token));
    const url = file?.payload?.url;
    const saved = await this.prisma.$transaction(async (tx) => {
      const { id } = await this.messages.conversation(tx, shopId, person, name, 'messenger');
      const { count } = await tx.message.createMany({
        data: [{ shopId, conversationId: id, channelId: page.id, outbound: echo, status: echo ? 'sent' : 'received', type, body: (e.message?.text ?? e.postback?.title ?? '').slice(0, 5000), data: echo ? { byHand: true } : url && type !== 'other' ? { url } : undefined, externalId: mid, createdAt: at }],
        skipDuplicates: true,
      });
      if (!count) return null;
      await tx.conversation.update({
        where: { id },
        // Staff wrote from Facebook's own inbox, so the bot steps back there as well.
        data: echo ? { lastMessageAt: at, botOffUntil: new Date(Date.now() + BOT_PAUSE_HOURS * HOUR), needsPerson: false, unread: 0 } : { lastInboundAt: at, lastMessageAt: at, unread: { increment: 1 } },
      });
      return tx.message.findUniqueOrThrow({ where: { externalId: mid }, select: { id: true } });
    });
    if (saved && !echo && type !== 'sticker') await this.jobs.add('bot.answer', { messageId: saved.id }, { delayMs: WAIT_MS });
  }

  /** Answers a buyer, or hands them to a person. Whatever happens, the message stays in the inbox. */
  async answer(messageId: string) {
    const message = await this.prisma.message.findUnique({ where: { id: messageId } });
    if (!message?.channelId) return;
    const { conversationId, shopId } = message;
    const newest = await this.prisma.message.findFirst({ where: { conversationId, outbound: false }, orderBy: NEWEST });
    // They wrote again meanwhile. That message brings its own answer.
    if (newest?.id !== messageId || message.createdAt.getTime() < Date.now() - HOUR) return;
    const page = await this.prisma.channel.findUnique({ where: { id: message.channelId }, include: { shop: { include: { subscription: true } } } });
    if (!page || !readReplies(page).bot || config().AI_PROVIDER === 'off' || !(await this.mayAnswer(page)) || (await this.switches.isOff('ai'))) return;
    const quiet = () => [{ botOffUntil: null }, { botOffUntil: { lt: new Date() } }];
    const { count } = await this.prisma.conversation.updateMany({ where: { id: conversationId, AND: [{ OR: [{ botSeenId: null }, { botSeenId: { not: messageId } }] }, { OR: quiet() }] }, data: { botSeenId: messageId } });
    if (!count) return;

    const talk = (await this.prisma.message.findMany({ where: { conversationId, createdAt: { gt: new Date(Date.now() - 48 * HOUR) } }, orderBy: NEWEST, take: 14 })).reverse();
    const language: Language = /[\u0980-\u09ff]/.test(message.body) ? 'bn' : page.shop.defaultLanguage;
    const today = await this.prisma.message.count({ where: { conversationId, outbound: true, sentById: null, createdAt: { gt: new Date(Date.now() - 24 * HOUR) } } });
    if (!message.body.trim() || asksForPerson(message.body) || today >= BOT_MAX_PER_DAY) return this.handOver(page, conversationId, language);

    let paid: PaidFrom;
    try {
      await this.ai.checkSpending(shopId);
      paid = await this.prisma.$transaction((tx) => this.credits.take(tx, shopId, BOT_CREDITS, null, 'bot'));
    } catch (e) {
      if (!(e instanceof ForbiddenException)) this.logger.warn(`Shop ${shopId}: ${e}`);
      return this.handOver(page, conversationId, language);
    }
    const text = await this.write(page, talk.map((m) => ({ buyer: !m.outbound, text: m.body || '(a photo or file)' }))).catch((e) => {
      if (!(e instanceof AiError)) this.logger.error(`Message ${messageId}: ${e instanceof Error ? e.stack : e}`);
      return null;
    });
    // Someone from the shop may have answered while the AI was writing.
    const free = await this.prisma.conversation.count({ where: { id: conversationId, OR: quiet() } });
    if (!text || !free) {
      await this.prisma.$transaction((tx) => this.credits.giveBack(tx, shopId, paid, null));
      return free ? this.handOver(page, conversationId, language) : undefined;
    }
    // Meta asks that people know when they talk to a program: at the start, and after a person or a long pause.
    const before = talk.filter((m) => m.outbound).at(-1);
    const isNew = !before || before.sentById || (before.data as { byHand?: boolean } | null)?.byHand || before.createdAt.getTime() < Date.now() - 24 * HOUR;
    await this.messages.sendText(page, conversationId, isNew ? `${text}\n\n${BOT_WORDS[language].intro}` : text, null);
    await this.prisma.conversation.updateMany({ where: { id: conversationId, botSeenId: messageId }, data: { unread: 0, needsPerson: false } });
  }

  /** A large shop doesn't fit in one question to the AI: what the buyer wrote about comes first, then the newest. */
  private async productsFor(shopId: string, talk: { buyer: boolean; text: string }[]) {
    const words = [...new Set(talk.filter((m) => m.buyer).slice(-4).flatMap((m) => m.text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u)).filter((w) => w.length > 2))].slice(-20);
    const find = (more: Prisma.ProductWhereInput) => this.prisma.product.findMany({ where: { shopId, status: 'active', ...more }, include: SELLABLE, orderBy: { createdAt: 'desc' }, take: MAX_PRODUCTS });
    const [newest, total] = await Promise.all([find({}), this.prisma.product.count({ where: { shopId, status: 'active' } })]);
    if (total <= newest.length || !words.length) return { products: newest, more: total - newest.length };
    const named = await find({ OR: words.flatMap((w) => [{ name: { contains: w, mode: 'insensitive' as const } }, { category: { name: { contains: w, mode: 'insensitive' as const } } }]) });
    // Those with the most of the buyer's words first, so a common word like "saree" doesn't push out "blue saree".
    const hits = (p: Sellable) => words.filter((w) => p.name.toLowerCase().includes(w)).length;
    named.sort((a, b) => hits(b) - hits(a));
    const products = [...new Map([...named.slice(0, MAX_PRODUCTS / 2), ...newest].map((p) => [p.id, p])).values()].slice(0, MAX_PRODUCTS);
    return { products, more: total - products.length };
  }

  /** The answer with its links, or null when a person should write it. */
  private async write(page: PageChannel, talk: { buyer: boolean; text: string }[]): Promise<string | null> {
    const { shop, shopId } = page;
    const { products, more } = await this.productsFor(shopId, talk);
    const facts: BotFacts = {
      name: shop.name,
      about: shop.about,
      address: shop.address,
      phone: shop.contactPhone ?? '',
      returnPolicy: shop.returnPolicy,
      delivery: `${formatTaka(shop.deliveryInside)} in Dhaka city, ${formatTaka(shop.deliveryOutside)} outside${shop.freeDeliveryMin ? `, free from ${formatTaka(shop.freeDeliveryMin)}` : ''}`,
      more,
      products: products.map((p) => {
        const { price, priceTo } = priceOf(p);
        return { name: p.name, price: `${formatTaka(price)}${priceTo ? ` to ${formatTaka(priceTo)}` : ''}`, soldOut: soldOut(p), options: p.variants.map((v) => `${v.name}${v.price ? ` ${formatTaka(v.price)}` : ''}${v.stock === 0 ? ' (sold out)' : ''}`), description: p.description.replace(/\s+/g, ' ').slice(0, 300) };
      }),
    };
    const { reply, products: chosen, needsPerson } = await this.writer.answer(facts, talk, async (task, usage, ms) => {
      await this.prisma.aiCall.create({ data: { shopId, task, ms, ...usage } });
    });
    const words = reply.trim();
    if (needsPerson || !words || words.length > 1200) return null;
    const amounts = [shop.deliveryInside, shop.deliveryOutside, shop.freeDeliveryMin ?? 0, ...products.flatMap((p) => [p.price, p.comparePrice ?? 0, ...p.variants.map((v) => v.price ?? p.price)])];
    // A wrong price or a link we didn't make is worse than a slow answer.
    if (wrongPrices(words, amounts).length || policyProblems(words).length || /https?:|www\./i.test(words)) {
      this.logger.warn(`Shop ${shopId}: held back an answer that failed the checks`);
      return null;
    }
    const links = [...new Set(chosen)].flatMap((n) => products[n - 1] ?? []).slice(0, 3).map((p) => `${p.name}\n${shopUrl(shop)}/p/${p.slug}?ref=${MESSENGER_REF}`);
    return [words, ...links].join('\n\n');
  }

  private async handOver(page: Channel, id: string, language: Language) {
    // The buyer is told once, then it is quiet until someone from the shop writes or the pause ends.
    const { count } = await this.prisma.conversation.updateMany({ where: { id, needsPerson: false }, data: { needsPerson: true } });
    await this.prisma.conversation.update({ where: { id }, data: { botOffUntil: new Date(Date.now() + BOT_PAUSE_HOURS * HOUR) } });
    if (count) await this.messages.sendText(page, id, BOT_WORDS[language].handover, null);
  }
}

export const soldOut = (p: Sellable) => (p.variants.length ? p.variants.every((v) => v.stock !== null && v.stock <= 0) : p.stock !== null && p.stock <= 0);
export function priceOf(p: Sellable): { price: number; priceTo: number | null } {
  const all = p.variants.length ? p.variants.map((v) => v.price ?? p.price) : [p.price];
  const [low, high] = [Math.min(...all), Math.max(...all)];
  return { price: low, priceTo: high > low ? high : null };
}
const seedOf = (id: string) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
