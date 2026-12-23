import { BadRequestException, HttpException, HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, type AiJob, type User } from '@sellora/db';
import {
  CREDIT_COSTS,
  bestHour,
  calendarStart,
  creditCost,
  dhakaTime,
  PLAN_NAMES,
  SCENES,
  formatTaka,
  planDays,
  policyProblems,
  postHour,
  wrongPrices,
  type AiStep,
  type Caption,
  type Language,
  type PolicyProblem,
  type StartAiJobInput,
} from '@sellora/shared';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { SwitchesService } from '../admin/switches.service';
import { busyHours } from '../common/busy-hours';
import { lockShop } from '../common/lock';
import { config } from '../config';
import { CreditsService, type PaidFrom } from '../credits/credits.service';
import { JobsService } from '../jobs/jobs.service';
import { MediaService, type ImageView } from '../media/media.service';
import { HOME, PagesService } from '../pages/pages.service';
import { PlansService, planError } from '../plans/plans.service';
import { PostsService, type Drawn } from '../posts/posts.service';
import { PrismaService } from '../prisma/prisma.service';
import { outsideShop } from '../prisma/shop-scope';
import { ImageProvider } from './images';
import { AiError, type Usage } from './model';
import { Writer, pageTexts, type Brief, type Facts, type Log } from './writer';

const MAX_TRIES = 3;
const STUCK_MS = 10 * 60_000;
const DAY = 24 * 60 * 60_000;
const UNAVAILABLE = "The AI isn't available right now. Your credits are back.";

type Input<T extends StartAiJobInput['type']> = Extract<StartAiJobInput, { type: T }>;
type Tx = Prisma.TransactionClient;
/** What a finished job leaves. `save` runs in the transaction that marks it done, so a job that ran twice saves once. */
type Result = { output: Prisma.InputJsonObject; save?: (tx: Tx) => Promise<Prisma.InputJsonObject | void> };
type Work = { job: AiJob; step: (step: AiStep) => Promise<unknown>; log: Log };

/**
 * AI work a seller asks for: credits are taken when a job starts and given back if it fails.
 * The steps are fixed. Each asks the model one question and checks the answer.
 */
@Injectable()
export class AiService {
  private readonly logger = new Logger('AI');

  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
    private readonly credits: CreditsService,
    private readonly jobs: JobsService,
    private readonly media: MediaService,
    private readonly pages: PagesService,
    private readonly posts: PostsService,
    private readonly writer: Writer,
    private readonly images: ImageProvider,
    private readonly switches: SwitchesService,
  ) {
    jobs.handle('ai.run', ({ id }: { id: string }) => this.run(id), 'ai');
    jobs.every('ai.sweep', 60_000, () => this.sweep());
  }

  async overview(shopId: string) {
    const [{ ai }, credits] = await Promise.all([this.plans.features(shopId), this.credits.summary(shopId)]);
    return { on: ai && config().AI_PROVIDER !== 'off', inPlan: ai, sample: config().AI_PROVIDER === 'sample', costs: CREDIT_COSTS, ...credits };
  }

  async start(shopId: string, user: User, input: StartAiJobInput) {
    const { requestId, ...rest } = input;
    const same = await this.prisma.aiJob.findUnique({ where: { shopId_requestId: { shopId, requestId } } });
    if (same) return view(same);

    const features = await this.plans.features(shopId);
    if (!features.ai) throw planError(`Your ${PLAN_NAMES[features.plan]} plan doesn't include AI. Move to Starter or a larger plan to use it.`);
    if (input.type === 'calendar' && !features.marketing) throw planError('The content calendar is part of the Pro plan.');
    if (config().AI_PROVIDER === 'off') throw new HttpException({ error: 'ai_off', message: "The AI isn't switched on yet." }, HttpStatus.SERVICE_UNAVAILABLE);
    await this.switches.requireOn('ai', 'The AI is off for a short while. Try again later.');
    await this.checkTarget(shopId, input);
    await this.checkSpending(shopId);

    const target = 'key' in input ? input.key : 'productId' in input ? input.productId : null;
    try {
      const job = await this.prisma.$transaction(async (tx) => {
        // Before the insert: its foreign key takes a weaker lock on the shop, and two jobs would then wait for each other.
        await lockShop(tx, shopId);
        const created = await tx.aiJob.create({
          data: { shopId, createdById: user.id, requestId, type: input.type, target, input: rest as Prisma.InputJsonObject, credits: creditCost(input), paidFrom: [] },
        });
        const paidFrom = await this.credits.take(tx, shopId, created.credits, created.id);
        return tx.aiJob.update({ where: { id: created.id }, data: { paidFrom } });
      });
      await this.jobs.add('ai.run', { id: job.id });
      return view(job);
    } catch (e) {
      // The same request twice at once: the first one won.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        return view(await this.prisma.aiJob.findUniqueOrThrow({ where: { shopId_requestId: { shopId, requestId } } }));
      }
      throw e;
    }
  }

  async get(shopId: string, id: string) {
    const job = await this.prisma.aiJob.findFirst({ where: { id, shopId } });
    if (!job) throw new NotFoundException({ error: 'job_not_found', message: 'Not found.' });
    const spec = (job.output as { spec?: never } | null)?.spec;
    return { ...view(job), images: spec ? await this.pages.images(shopId, [spec]) : {} };
  }

  /** The seller took the result, so it isn't offered again. */
  async use(shopId: string, id: string) {
    await this.prisma.aiJob.updateMany({ where: { id, shopId, status: 'done', usedAt: null }, data: { usedAt: new Date() } });
    return { ok: true };
  }

  /** Errors a seller can fix are said before any credits are taken. */
  private async checkTarget(shopId: string, input: StartAiJobInput) {
    if ('key' in input && input.key !== HOME) await this.product(shopId, input.key);
    if ('productId' in input && input.productId) await this.product(shopId, input.productId);
    if (input.type === 'page' && input.key === HOME && !(await this.prisma.product.count({ where: { shopId, status: 'active' } }))) {
      throw new BadRequestException({ error: 'no_products', message: 'Add a product first, so the page has something to sell.' });
    }
    if (input.type === 'calendar') {
      const { productIds } = input;
      const onSale = await this.prisma.product.count({ where: { shopId, status: 'active', ...(productIds.length ? { id: { in: productIds } } : {}) } });
      if (!onSale || onSale < new Set(productIds).size) throw new BadRequestException({ error: 'no_products', message: 'Choose products that are on sale.' });
    }
    const ids = 'imageId' in input ? [input.imageId] : 'imageIds' in input ? input.imageIds : [];
    if (ids.length && (await this.prisma.media.count({ where: { shopId, id: { in: ids } } })) !== new Set(ids).size) {
      throw new BadRequestException({ error: 'unknown_image', message: 'A photo is missing. Upload it again.' });
    }
  }

  /** Stops AI work when it costs us far more than it should. */
  async checkSpending(shopId: string) {
    const spent = (where: Prisma.AiCallWhereInput) => this.prisma.aiCall.aggregate({ where, _sum: { costMicros: true } }).then((r) => (r._sum.costMicros ?? 0) / 1e6);
    const [shop, everyone] = await Promise.all([
      spent({ shopId, createdAt: { gt: new Date(Date.now() - 30 * DAY) } }),
      outsideShop(() => spent({ createdAt: { gt: new Date(Date.now() - DAY) } })),
    ]);
    const { AI_SHOP_MONTHLY_USD, AI_DAILY_USD } = config();
    if (everyone >= AI_DAILY_USD) this.logger.error(`ALERT: AI cost $${everyone.toFixed(2)} in 24 hours, the limit is $${AI_DAILY_USD}. New jobs are refused.`);
    if (shop >= AI_SHOP_MONTHLY_USD) this.logger.error(`ALERT: shop ${shopId} cost $${shop.toFixed(2)} in 30 days. New jobs are refused.`);
    if (everyone >= AI_DAILY_USD || shop >= AI_SHOP_MONTHLY_USD) {
      throw new HttpException({ error: 'ai_paused', message: 'The AI is paused for now. We are looking into it. No credits were used.' }, HttpStatus.SERVICE_UNAVAILABLE);
    }
  }

  /** Finds jobs that Redis lost or that a stopped worker left behind. */
  async sweep() {
    const lost = await this.prisma.aiJob.findMany({
      where: { OR: [{ status: 'queued', createdAt: { lt: new Date(Date.now() - 2 * 60_000) } }, { status: 'running', startedAt: { lt: new Date(Date.now() - STUCK_MS) } }] },
      select: { id: true },
      take: 100,
    });
    for (const { id } of lost) await this.jobs.add('ai.run', { id });
  }

  async run(id: string) {
    const { count } = await this.prisma.aiJob.updateMany({
      where: { id, OR: [{ status: 'queued' }, { status: 'running', startedAt: { lt: new Date(Date.now() - STUCK_MS) } }] },
      data: { status: 'running', startedAt: new Date(), attempts: { increment: 1 } },
    });
    if (!count) return;
    const job = await this.prisma.aiJob.findUniqueOrThrow({ where: { id } });
    if (job.attempts > MAX_TRIES) return this.fail(job, UNAVAILABLE);
    try {
      const work: Work = {
        job,
        step: (step) => this.prisma.aiJob.update({ where: { id }, data: { step } }),
        log: (task, usage, ms) => this.log(job, task, usage, ms),
      };
      const { output, save } = await this.work(work);
      await this.prisma.$transaction(async (tx) => {
        const mine = await tx.aiJob.updateMany({ where: { id, status: 'running', attempts: job.attempts }, data: { status: 'done', finishedAt: new Date() } });
        if (!mine.count) return;
        const more = (await save?.(tx)) ?? {};
        await tx.aiJob.update({ where: { id }, data: { output: { ...output, ...more } } });
      });
    } catch (e) {
      const known = e instanceof AiError ? e : null;
      if (!known) this.logger.error(`Job ${id} (${job.type}) failed: ${e instanceof Error ? e.stack : e}`);
      if ((known ? known.retry : true) && job.attempts < MAX_TRIES) {
        await this.prisma.aiJob.updateMany({ where: { id, status: 'running', attempts: job.attempts }, data: { status: 'queued' } });
        await this.jobs.add('ai.run', { id }, { delayMs: job.attempts * 5000 });
      } else {
        await this.fail(job, known?.message ?? UNAVAILABLE);
      }
    }
  }

  private async fail(job: AiJob, error: string) {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.aiJob.updateMany({ where: { id: job.id, status: 'running', attempts: job.attempts }, data: { status: 'failed', error, finishedAt: new Date() } });
      if (count) await this.credits.giveBack(tx, job.shopId, job.paidFrom as PaidFrom, job.id);
    });
  }

  private async log(job: Pick<AiJob, 'id' | 'shopId'>, task: string, usage: Usage, ms: number) {
    await this.prisma.aiCall.create({ data: { shopId: job.shopId, jobId: job.id, task, ms, ...usage } });
  }

  /* The kinds of work */

  private work(work: Work): Promise<Result> {
    const input = work.job.input as unknown as StartAiJobInput;
    switch (input.type) {
      case 'page':
        return this.page(work, input);
      case 'section':
        return this.section(work, input);
      case 'posts':
        return this.post(work, input);
      case 'calendar':
        return this.calendar(work, input);
      case 'rewrite':
        return this.rewrite(work, input);
      case 'cutout':
      case 'scene':
        return this.picture(work, input);
    }
  }

  private async page({ job, step, log }: Work, input: Input<'page'>): Promise<Result> {
    const kind = input.key === HOME ? 'home' : 'product';
    await step('reading');
    const about = await this.study(job.shopId, input.key, input.language, log);
    await step('writing');
    const spec = await this.writer.page(kind, about.facts, about.brief, about.photoIds, input.language, input.notes, log);
    await step('checking');
    const warnings = await this.review(pageTexts(spec), about, input.language, log);
    return { output: { spec: spec as unknown as Prisma.InputJsonObject, warnings } };
  }

  private async section({ job, step, log }: Work, input: Input<'section'>): Promise<Result> {
    await step('reading');
    const about = await this.study(job.shopId, input.key, input.language, log);
    await step('writing');
    const section = await this.writer.section(input.section, about.facts, about.brief, about.photoIds, input.language, input.notes, log);
    const texts = pageTexts({ version: 1, theme: null, sections: [section] });
    return { output: { section: section as unknown as Prisma.InputJsonObject, warnings: this.rules(texts, about) } };
  }

  private async post({ job, step, log }: Work, input: Input<'posts'>): Promise<Result> {
    const { shopId } = job;
    const language = input.languages[0]!;
    await step('reading');
    const about = await this.study(shopId, input.productId, language, log);
    await step('writing');
    const words = await this.writer.posts(about.facts, about.brief, input.languages, input.notes, log);
    await step('drawing');
    const photos = about.photoIds;
    // A generated scene is worth it only from a provider that makes real ones. The seller's photo is the fallback.
    const scene = photos[0] && this.images.name !== 'local' ? await this.makeScene(job, photos[0], about.brief.sceneIdea).catch(() => null) : null;
    const designs = [
      { design: 'photo' as const, headline: words.photoHeadline, points: [], photoId: scene?.id ?? photos[0] ?? null },
      { design: 'offer' as const, headline: words.offerHeadline, points: [], photoId: photos[1] ?? photos[0] ?? null },
      { design: 'points' as const, headline: words.pointsHeadline, points: words.points, photoId: photos[2] ?? photos[0] ?? null },
    ];
    const drawn: Drawn[] = [];
    for (const design of designs) drawn.push(await this.posts.draw(shopId, input.productId, design, language));
    await step('checking');
    const warnings = await this.review([...words.captions.map((c) => c.text), ...designs.map((d) => [d.headline, ...d.points].join('\n'))], about, language, log);
    return {
      output: { warnings },
      save: async (tx) => ({ postId: await this.posts.createFromAi(tx, shopId, job.createdById, input.productId, words.captions, drawn) }),
    };
  }

  /** Posts for the coming weeks: our code picks the days, the AI the product and the idea for each. */
  private async calendar({ job, step, log }: Work, input: Input<'calendar'>): Promise<Result> {
    const { shopId } = job;
    const { language } = input;
    await step('reading');
    // From the day it was asked for, so a job that runs past midnight plans what was paid for.
    const days = planDays(calendarStart(job.createdAt), input.weeks, input.perWeek);
    const shop = await this.shopFacts(shopId);
    const sold = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: { order: { shopId, status: { not: 'cancelled' }, createdAt: { gte: new Date(Date.now() - 90 * DAY) } } },
      _sum: { quantity: true },
    });
    const bought = new Map(sold.map((s) => [s.productId, s._sum.quantity ?? 0]));
    const found = await this.prisma.product.findMany({
      where: { shopId, status: 'active', ...(input.productIds.length ? { id: { in: input.productIds } } : {}) },
      include: { images: { orderBy: { position: 'asc' }, take: 4 }, variants: { orderBy: { position: 'asc' } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    // Best sellers first. The newest follow, in the order they came.
    const products = found.sort((a, b) => (bought.get(b.id) ?? 0) - (bought.get(a.id) ?? 0)).slice(0, 20);
    if (!products.length) throw new AiError('There is nothing on sale to post about. Your credits are back.');
    const facts: Facts = {
      ...shop,
      products: products.map((p) => ({ name: p.name, description: p.description, price: p.price, comparePrice: p.comparePrice, options: p.variants.map((v) => v.name) })),
    };
    await step('writing');
    const plan = await this.writer.plan(facts, days, language, input.notes, log);
    const words = await this.writer.planned(facts, plan, language, input.notes, log);
    await step('drawing');
    const hour = postHour(bestHour(await busyHours(this.prisma, shopId, new Date(Date.now() - 90 * DAY))).hour);
    const used = new Map<string, number>();
    const ready: { productId: string; caption: Caption; drawn: Drawn; plannedAt: Date; idea: string }[] = [];
    for (const [i, slot] of plan.entries()) {
      const product = products[slot.product]!;
      const w = words[i]!;
      // Each time a product comes back, its next photo.
      const nth = used.get(product.id) ?? 0;
      used.set(product.id, nth + 1);
      const design = { design: slot.design, headline: w.headline, points: slot.design === 'points' ? w.points : [], photoId: product.images[nth % Math.max(1, product.images.length)]?.id ?? null };
      ready.push({
        productId: product.id,
        caption: { tone: slot.design === 'offer' ? 'offer' : 'friendly', language, text: w.caption },
        drawn: await this.posts.draw(shopId, product.id, design, language),
        plannedAt: dhakaTime(slot.day, hour),
        idea: slot.idea,
      });
    }
    return {
      output: { planned: ready.length },
      save: async (tx) => {
        for (const p of ready) await this.posts.createFromAi(tx, shopId, job.createdById, p.productId, [p.caption], [p.drawn], { plannedAt: p.plannedAt, idea: p.idea });
      },
    };
  }

  private async rewrite({ job, step, log }: Work, input: Input<'rewrite'>): Promise<Result> {
    const { shopId } = job;
    await step('reading');
    const facts = await this.shopFacts(shopId);
    const saved = input.productId ? await this.product(shopId, input.productId) : null;
    facts.product = {
      name: input.name || saved?.name || '',
      description: input.what === 'description' ? input.text : (saved?.description ?? ''),
      price: saved?.price ?? 0,
      comparePrice: saved?.comparePrice ?? null,
      options: saved?.variants.map((v) => v.name) ?? [],
    };
    const photos = await this.readPhotos(shopId, input.imageIds.slice(0, 2));
    if (!facts.product.name && !input.text && !photos.length) throw new AiError('Add a name, a few words or a photo first. Your credits are back.');
    await step('writing');
    const text = await this.writer.rewrite(input, facts, photos, log);
    return { output: { text, warnings: this.rules([text], { facts, prices: saved ? undefined : 'any' }) } };
  }

  private async picture({ job, step }: Work, input: Input<'cutout'> | Input<'scene'>): Promise<Result> {
    await step('drawing');
    if (input.type === 'scene') {
      const image = await this.makeScene(job, input.imageId, `${SCENES[input.scene].prompt}${input.notes ? `. ${input.notes}` : ''}`);
      return { output: { image } };
    }
    const start = Date.now();
    const cut = await this.images.cutout(await this.media.bytes(job.shopId, input.imageId));
    await this.log(job, 'cutout', this.pictureCost('cutout'), Date.now() - start);
    const product = await sharp(cut).resize(1060, 1060, { fit: 'inside' }).toBuffer();
    const file = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: '#ffffff' } }).composite([{ input: product, gravity: 'center' }]).png().toBuffer();
    return { output: { image: await this.media.save(job.shopId, file, 'cutout') } };
  }

  private async makeScene(job: AiJob, imageId: string, prompt: string): Promise<ImageView> {
    const start = Date.now();
    const file = await this.images.scene(await this.media.bytes(job.shopId, imageId), prompt);
    await this.log(job, 'scene', this.pictureCost('scene'), Date.now() - start);
    return this.media.save(job.shopId, file, 'scene');
  }

  private pictureCost(what: 'cutout' | 'scene'): Usage {
    return { model: this.images.name, tokensIn: 0, tokensOut: 0, cacheRead: 0, cacheWrite: 0, costMicros: this.images.cost[what] };
  }

  /* What the AI is told */

  private async product(shopId: string, id: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, shopId },
      include: { variants: { orderBy: { position: 'asc' } }, images: { orderBy: { position: 'asc' } } },
    });
    if (!product) throw new NotFoundException({ error: 'product_not_found', message: 'Product not found.' });
    return product;
  }

  private async shopFacts(shopId: string): Promise<Facts & { charges: number[] }> {
    const shop = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } });
    const free = shop.freeDeliveryMin ? `, free from ${formatTaka(shop.freeDeliveryMin)}` : '';
    return {
      shop: {
        name: shop.name,
        category: shop.category,
        about: shop.about,
        returnPolicy: shop.returnPolicy,
        delivery: `all 64 districts, ${formatTaka(shop.deliveryInside)} inside Dhaka city and ${formatTaka(shop.deliveryOutside)} outside${free}`,
      },
      product: null,
      charges: [shop.deliveryInside, shop.deliveryOutside, shop.freeDeliveryMin ?? 0],
    };
  }

  /** Reads the product once. The result is kept until the product changes, so later jobs cost less. */
  private async study(shopId: string, key: string, language: Language, log: Log) {
    const facts = await this.shopFacts(shopId);
    let photoIds: string[];
    let saved: { id: string; brief: unknown; briefKey: string | null } | null = null;
    if (key === HOME) {
      const products = await this.prisma.product.findMany({ where: { shopId, status: 'active' }, include: { images: { orderBy: { position: 'asc' }, take: 1 } }, orderBy: { createdAt: 'desc' }, take: 30 });
      facts.catalog = products.map((p) => p.name);
      photoIds = products.flatMap((p) => p.images.map((i) => i.id)).slice(0, 6);
    } else {
      const product = await this.product(shopId, key);
      const { name, description, price, comparePrice, variants } = product;
      facts.product = { name, description, price, comparePrice, options: variants.map((v) => v.name) };
      photoIds = product.images.map((i) => i.id).slice(0, 8);
      saved = product;
    }
    const briefKey = createHash('sha256').update(JSON.stringify([facts, photoIds, language])).digest('hex').slice(0, 32);
    if (saved?.briefKey === briefKey && saved.brief) return { facts, photoIds, brief: saved.brief as Brief };

    const brief = await this.writer.brief(facts, await this.readPhotos(shopId, photoIds.slice(0, 4)), language, log);
    if (!brief.allowed) {
      throw new AiError(`Facebook doesn't allow shops to sell this, so we can't write about it. ${brief.notAllowedReason} Your credits are back.`);
    }
    if (saved) await this.prisma.product.update({ where: { id: saved.id }, data: { brief, briefKey } });
    return { facts, photoIds, brief };
  }

  /** Small enough to read cheaply, large enough to see the fabric. */
  private readPhotos(shopId: string, ids: string[]): Promise<Buffer[]> {
    return Promise.all(ids.map(async (id) => sharp(await this.media.bytes(shopId, id)).resize(1000, 1000, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer()));
  }

  /* Checks. The seller sees what was found and decides. */

  private rules(texts: string[], { facts, prices }: { facts: Facts & { charges?: number[] }; prices?: 'any' }): PolicyProblem[] {
    const all = texts.join('\n');
    const p = facts.product;
    const allowed = [...(facts.charges ?? []), ...(p ? [p.price, p.comparePrice ?? 0, (p.comparePrice ?? 0) - p.price] : [])];
    const wrong = prices === 'any' ? [] : wrongPrices(all, allowed);
    return [...policyProblems(all), ...[...new Set(wrong)].map((quote) => ({ quote, why: 'This amount is not the price or delivery charge in your shop.' }))];
  }

  private async review(texts: string[], about: { facts: Facts }, language: Language, log: Log): Promise<PolicyProblem[]> {
    const rules = this.rules(texts, about);
    // The second reader is a bonus. Its failure must not cost the seller a finished page.
    const read = await this.writer.check(texts, about.facts, language, log).catch(() => []);
    return [...rules, ...read.filter((r) => !rules.some((x) => x.quote === r.quote))];
  }
}

function view(job: AiJob) {
  const { spec, section, text, image, postId, planned, warnings } = (job.output ?? {}) as Record<string, unknown>;
  return {
    id: job.id,
    type: job.type,
    status: job.status,
    step: job.step,
    error: job.error,
    credits: job.credits,
    target: job.target,
    createdAt: job.createdAt,
    result: job.status === 'done' ? { spec, section, text, image, postId, planned, warnings: warnings ?? [] } : null,
  };
}
