import { calendarStart, creditCost, dhakaDay, planDays } from '@sellora/shared';
import { randomUUID } from 'node:crypto';
import { TextModel, type SampleModel } from '../src/ai/model';
import { CreditsService } from '../src/credits/credits.service';
import { JobsService } from '../src/jobs/jobs.service';
import { MetaApi, type MockMeta } from '../src/meta/meta-api';
import { startApp, type Harness, type Seller } from './harness';

type Post = { id: string; status: string; plannedAt: string; scheduledAt: string | null; idea: string; caption: string; link: string; images: unknown[]; product: { id: string } };

describe('Phase 5: content calendar', () => {
  let h: Harness;
  let seller: Seller;
  let model: SampleModel;
  let meta: MockMeta;
  let saree: { id: string };
  let mug: { id: string };

  const plan = { type: 'calendar', weeks: 2, perWeek: 5, language: 'en' };
  const cost = () => creditCost({ type: 'calendar', weeks: 2, perWeek: 5 });
  const start = (body: object = {}) => h.as(seller, 'post', '/ai/jobs').send({ requestId: randomUUID(), ...plan, ...body });
  const balance = async () => (await h.as(seller, 'get', '/ai').expect(200)).body.balance;
  const drain = () => h.app.get(JobsService).drain();
  async function finish(body: object = {}) {
    const { body: job } = await start(body).expect(202);
    await drain();
    return (await h.as(seller, 'get', `/ai/jobs/${job.id}`).expect(200)).body;
  }
  /** Two weeks from tomorrow can reach into the next month. */
  async function planned(): Promise<Post[]> {
    const days = planDays(calendarStart(Date.now()), 2, 5).map((d) => d.day);
    const months = [...new Set(days.map((d) => d.slice(0, 7)))];
    const all = await Promise.all(months.map(async (m) => (await h.as(seller, 'get', `/posts/calendar?month=${m}`).expect(200)).body.posts as Post[]));
    return all.flat().sort((a, b) => a.plannedAt.localeCompare(b.plannedAt));
  }
  async function connect() {
    const { url } = (await h.as(seller, 'post', '/channels/facebook/login').expect(200)).body;
    const { ticket, pages } = (await h.as(seller, 'post', '/channels/facebook/finish').send({ code: 'abc', state: new URL(url).searchParams.get('state') }).expect(200)).body;
    return (await h.as(seller, 'post', '/channels/facebook/pages').send({ ticket, pageIds: [pages[0].id] }).expect(201)).body.pages[0].id as string;
  }

  beforeAll(async () => {
    h = await startApp();
    model = h.app.get(TextModel);
    meta = h.app.get(MetaApi);
  });
  beforeEach(async () => {
    await drain();
    await h.reset();
    model.answers.clear();
    model.asked.length = 0;
    meta.posts.length = 0;
    seller = await h.newSeller('01711111111', 'rupkotha');
    await h.setPlan(seller, 'pro');
    await h.prisma.$transaction((tx) => h.app.get(CreditsService).grant(tx, seller.shopId, 'gift', 200, null));
    saree = await h.newProduct(seller, { description: 'Pure cotton. 5.5 metres long.' });
    mug = await h.newProduct(seller, { name: 'Clay Mug', price: 25000, description: 'Holds 300 ml.' });
  });
  afterAll(() => h.app.close());

  it('plans two weeks of drafts, spread out, each with its own words, picture and link', async () => {
    const before = await balance();
    const job = await finish({ notes: 'New colours' });
    const days = planDays(calendarStart(Date.now()), 2, 5).map((d) => d.day);
    expect(job).toMatchObject({ status: 'done', result: { planned: days.length } });
    expect(await balance()).toBe(before - cost());
    const posts = await planned();
    expect(posts.map((p) => dhakaDay(Date.parse(p.plannedAt)))).toEqual(days);
    // Too few orders to know better: 8 in the evening.
    expect(new Set(posts.map((p) => p.plannedAt.slice(11, 16)))).toEqual(new Set(['14:00']));
    for (const p of posts) {
      expect(p).toMatchObject({ status: 'draft', scheduledAt: null });
      expect(p.images).toHaveLength(1);
      expect(p.caption).toContain(p.link);
      expect(p.idea).not.toBe('');
    }
    expect(new Set(posts.map((p) => p.product.id))).toEqual(new Set([saree.id, mug.id]));
    // One plan, then the words five at a time.
    expect(model.asked.map((a) => a.task)).toEqual(['plan', ...Array(Math.ceil(days.length / 5)).fill('planned')]);
    expect(model.asked[0]!.text).toContain('<seller>New colours</seller>');
    expect(meta.posts).toHaveLength(0);
  });

  it('fills days the AI forgot and ignores products that do not exist', async () => {
    model.answers.set('plan', () => ({ posts: [{ day: 1, product: 2, design: 'offer', idea: 'Tea time' }, { day: 2, product: 99, design: 'photo', idea: 'x' }, { day: 77, product: 1, design: 'photo', idea: 'x' }] }));
    expect((await finish()).status).toBe('done');
    const posts = await planned();
    expect(posts).toHaveLength(planDays(calendarStart(Date.now()), 2, 5).length);
    // The other product was not chosen by the AI, so it may have had a reason.
    expect(new Set(posts.map((p) => p.product.id)).size).toBe(1);
    expect(posts[0]!.idea).toBe('Tea time');
  });

  it('gives the credits back when nothing may be posted, or a post is missing for good', async () => {
    const before = await balance();
    model.answers.set('plan', () => ({ posts: [] }));
    expect((await finish()).error).toContain('no product it can write');
    model.answers.clear();
    model.answers.set('planned', () => ({ posts: [] }));
    const { body } = await start().expect(202);
    await h.prisma.aiJob.update({ where: { id: body.id }, data: { attempts: 2 } });
    await drain();
    expect((await h.as(seller, 'get', `/ai/jobs/${body.id}`)).body.status).toBe('failed');
    expect(await balance()).toBe(before);
    expect(await planned()).toEqual([]);
  });

  it('schedules all drafts on a Page at their own time, except those that need a look', async () => {
    await finish();
    const channelId = await connect();
    const posts = await planned();
    await h.as(seller, 'patch', `/posts/${posts[0]!.id}`).send({ caption: '100% guaranteed' }).expect(200);
    const all = { channelId, ids: posts.map((p) => p.id) };
    expect((await h.as(seller, 'post', '/posts/schedule').send(all).expect(200)).body).toEqual({ scheduled: posts.length - 1, skipped: 1 });
    const after = await planned();
    expect(after[0]!.status).toBe('draft');
    expect(after.slice(1).every((p) => p.status === 'scheduled' && p.scheduledAt === p.plannedAt)).toBe(true);
    // Twice changes nothing.
    expect((await h.as(seller, 'post', '/posts/schedule').send(all).expect(200)).body.scheduled).toBe(0);
    // Taken off the Page's list, it goes back to its place on the calendar.
    await h.as(seller, 'delete', `/posts/${posts[1]!.id}/publish`).expect(200);
    expect((await planned())[1]).toMatchObject({ status: 'draft', plannedAt: posts[1]!.plannedAt });
  });

  it('plans only chosen products, for Pro shops, and hides it from others', async () => {
    await finish({ productIds: [mug.id] });
    const posts = await planned();
    expect(new Set(posts.map((p) => p.product.id))).toEqual(new Set([mug.id]));
    const rival = await h.newSeller('01722222222', 'rival');
    const theirs = await h.newProduct(rival, { name: 'Lamp' });
    expect((await start({ productIds: [theirs.id] })).body.error).toBe('no_products');
    await h.expectPrivate(seller, rival, [['get', '/posts/calendar?month=2027-01'], ['post', '/posts/schedule', { channelId: 'x', ids: [posts[0]!.id] }]]);
    await h.setPlan(rival, 'pro');
    await h.as(rival, 'post', '/posts/schedule').send({ channelId: 'x', ids: [posts[0]!.id] }).expect(404);
    await h.as(seller, 'get', '/posts/calendar?month=2027-13').expect(400);
    await h.setPlan(seller, 'growth');
    expect((await start()).status).toBe(403);
    await h.as(seller, 'post', '/posts/schedule').send({ channelId: 'x', ids: [posts[0]!.id] }).expect(403);
  });
});
