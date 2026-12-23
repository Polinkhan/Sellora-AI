import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import type { Post, User } from '@sellora/db';
import { MAX_SCHEDULE_DAYS, type PublishPostInput, type ScheduleAllInput } from '@sellora/shared';
import { SwitchesService } from '../admin/switches.service';
import { OutsideError } from '../common/outside';
import { JobsService } from '../jobs/jobs.service';
import { MediaService } from '../media/media.service';
import { PlansService, planError } from '../plans/plans.service';
import { PostsService } from '../posts/posts.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChannelsService } from './channels.service';
import { MetaApi } from './meta-api';

const STUCK_MS = 10 * 60_000;

/** Puts posts on Facebook Pages, now or at a chosen time. */
@Injectable()
export class PublishingService {
  private readonly logger = new Logger('Publishing');

  constructor(
    private readonly prisma: PrismaService,
    private readonly posts: PostsService,
    private readonly media: MediaService,
    private readonly channels: ChannelsService,
    private readonly plans: PlansService,
    private readonly meta: MetaApi,
    private readonly jobs: JobsService,
    private readonly switches: SwitchesService,
  ) {
    jobs.handle('post.publish', ({ id }: { id: string }) => this.run(id));
    jobs.every('posts.sweep', 60_000, () => this.sweep());
  }

  async publish(shopId: string, user: User, id: string, { channelId, at }: PublishPostInput) {
    const post = await this.posts.find(shopId, id);
    if (post.status === 'publishing' || post.status === 'published') throw new BadRequestException({ error: 'post_published', message: 'This post is on Facebook already.' });
    if (!(await this.plans.features(shopId)).facebookPages) throw planError('Publishing to a Facebook Page is part of the Starter plan and larger ones.');
    const channel = await this.prisma.channel.findFirst({ where: { id: channelId, shopId, kind: 'facebook' } });
    if (!channel) throw new NotFoundException({ error: 'not_connected', message: 'Connect this Page first.' });
    if (channel.problem) throw new BadRequestException({ error: 'channel_problem', message: channel.problem });
    if (!post.caption.trim() && !post.imageIds.length) throw new BadRequestException({ error: 'empty_post', message: 'Write a caption or add a picture first.' });
    const time = at ? new Date(at) : new Date();
    if (at && (time.getTime() < Date.now() + 60_000 || time.getTime() > Date.now() + MAX_SCHEDULE_DAYS * 24 * 60 * 60_000)) {
      throw new BadRequestException({ error: 'invalid_input', fields: [{ field: 'at', message: `Choose a time from now up to ${MAX_SCHEDULE_DAYS} days ahead.` }] });
    }
    // The worker may have taken it since we looked. Scheduling it again would post it twice.
    const { count } = await this.prisma.post.updateMany({ where: { id, shopId, status: { notIn: ['publishing', 'published'] } }, data: { status: 'scheduled', channelId, scheduledAt: time, problem: null } });
    if (!count) throw new BadRequestException({ error: 'post_published', message: 'This post is on Facebook already.' });
    await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: at ? 'post.scheduled' : 'post.published', entity: 'post', entityId: id } });
    await this.jobs.add('post.publish', { id }, { delayMs: Math.max(0, time.getTime() - Date.now()) });
    return this.posts.get(shopId, id);
  }

  /** Planned posts, each at its own time. A post that needs a look is left for the seller. */
  async scheduleAll(shopId: string, user: User, { channelId, ids }: ScheduleAllInput) {
    if (!(await this.plans.features(shopId)).marketing) throw planError('The content calendar is part of the Pro plan.');
    let scheduled = 0;
    let skipped = 0;
    for (const id of new Set(ids)) {
      const post = await this.posts.get(shopId, id);
      if (post.status !== 'draft' || !post.plannedAt || post.plannedAt.getTime() < Date.now() + 5 * 60_000 || post.warnings.length || (!post.caption.trim() && !post.images.length)) {
        skipped += 1;
        continue;
      }
      await this.publish(shopId, user, id, { channelId, at: post.plannedAt.toISOString() });
      scheduled += 1;
    }
    return { scheduled, skipped };
  }

  async unschedule(shopId: string, id: string) {
    await this.prisma.post.updateMany({ where: { id, shopId, status: 'scheduled' }, data: { status: 'draft', scheduledAt: null } });
    return this.posts.get(shopId, id);
  }

  /** Posts whose job was lost, and posts a stopped worker left half done. */
  async sweep() {
    const now = Date.now();
    const due = await this.prisma.post.findMany({ where: { status: 'scheduled', scheduledAt: { lte: new Date(now - 30_000) } }, select: { id: true }, take: 100 });
    for (const { id } of due) await this.jobs.add('post.publish', { id });
    const stuck = await this.prisma.post.findMany({ where: { status: 'publishing', startedAt: { lt: new Date(now - STUCK_MS) } }, take: 50 });
    for (const post of stuck) await this.settle(post, "We couldn't confirm that this was published.");
  }

  async run(id: string) {
    if (await this.switches.isOff('publishing')) return;
    // Rescheduled for later, cancelled, or taken by another worker: nothing to do.
    const { count } = await this.prisma.post.updateMany({ where: { id, status: 'scheduled', scheduledAt: { lte: new Date() } }, data: { status: 'publishing', startedAt: new Date() } });
    if (!count) return;
    const post = await this.prisma.post.findUniqueOrThrow({ where: { id }, include: { channel: true, shop: { select: { subdomain: true } } } });
    const { channel } = post;
    if (!channel) return this.fail(post, 'The Page was disconnected.');
    if (!(await this.plans.features(post.shopId)).facebookPages) return this.fail(post, "Your plan doesn't include publishing to a Page.");
    try {
      const photos: Buffer[] = [];
      for (const imageId of post.imageIds) photos.push(await this.media.bytes(post.shopId, imageId));
      const { link } = await this.posts.get(post.shopId, id);
      const { id: externalId, url } = await this.meta.publish(channel.externalId, this.channels.secrets(channel).token, { message: post.caption, photos, link });
      await this.done(post, externalId, url);
    } catch (e) {
      await this.channels.failed(channel, e);
      if (e instanceof OutsideError && e.kind !== 'unsure') return this.fail(post, e.kind === 'auth' ? 'Facebook no longer accepts this connection. Connect the Page again in Channels.' : `Facebook says: ${e.message}`);
      if (!(e instanceof OutsideError)) this.logger.error(`Post ${id}: ${e instanceof Error ? e.stack : e}`);
      await this.settle(post, "Facebook didn't answer.");
    }
  }

  /** No clear answer: look on the Page before saying it failed, so the seller doesn't post twice. */
  private async settle(post: Post, why: string) {
    const channel = post.channelId ? await this.prisma.channel.findUnique({ where: { id: post.channelId } }) : null;
    // The link's code is unique. A caption without it is matched by its opening words.
    const mark = post.caption.includes(post.code) ? post.code : post.caption.slice(0, 80);
    const found = channel && mark ? await this.meta.findPost(channel.externalId, this.channels.secrets(channel).token, mark).catch(() => null) : null;
    if (found) await this.done(post, found.id, found.url);
    else await this.fail(post, `${why} Look at your Page before you try again, so it isn't posted twice.`);
  }

  private async done(post: Post, externalId: string, permalink: string) {
    await this.prisma.post.updateMany({ where: { id: post.id, status: 'publishing' }, data: { status: 'published', publishedAt: new Date(), externalId, permalink, problem: null } });
  }

  private async fail(post: Post, problem: string) {
    await this.prisma.post.updateMany({ where: { id: post.id, status: 'publishing' }, data: { status: 'failed', scheduledAt: null, problem } });
  }
}
