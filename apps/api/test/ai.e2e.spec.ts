import sharp from 'sharp';
import { randomUUID } from 'node:crypto';
import { AiService } from '../src/ai/ai.service';
import { ImageProvider } from '../src/ai/images';
import { AiError, SampleModel, TextModel } from '../src/ai/model';
import { CreditsService } from '../src/credits/credits.service';
import { JobsService } from '../src/jobs/jobs.service';
import { startApp, type Harness, type Seller } from './harness';

const DAY = 24 * 60 * 60_000;

describe('Phase 2: AI pages, posts, pictures and credits', () => {
  let h: Harness;
  let seller: Seller;
  let rival: Seller;
  let model: SampleModel;
  let product: { id: string; slug: string };

  /** A saree-coloured box on a plain background. */
  const photo = (background = '#eeeeee') =>
    sharp({ create: { width: 900, height: 900, channels: 3, background } })
      .composite([{ input: { create: { width: 400, height: 500, channels: 3, background: '#a01030' } }, left: 250, top: 200 }])
      .jpeg()
      .toBuffer();
  const upload = async (who = seller) => (await h.as(who, 'post', '/media').attach('file', await photo(), 'a.jpg').expect(201)).body as { id: string };
  const start = (body: object, who = seller) => h.as(who, 'post', '/ai/jobs').send({ requestId: randomUUID(), ...body });
  const credits = async (who = seller) => (await h.as(who, 'get', '/ai').expect(200)).body.balance;
  const drain = () => h.app.get(JobsService).drain();
  async function finish(body: object) {
    const { body: job } = await start(body).expect(202);
    await drain();
    return (await h.as(seller, 'get', `/ai/jobs/${job.id}`).expect(200)).body;
  }

  beforeAll(async () => {
    h = await startApp();
    model = h.app.get(TextModel);
  });
  beforeEach(async () => {
    await h.reset();
    model.answers.clear();
    model.asked.length = 0;
    seller = await h.newSeller('01711111111', 'rupkotha');
    rival = await h.newSeller('01722222222', 'rival-shop');
    const { id } = await upload();
    product = await h.newProduct(seller, { description: 'Pure cotton. 5.5 metres long.', imageIds: [id] });
  });
  afterAll(() => h.app.close());

  it('writes a product page that can be published as it is', async () => {
    expect(await credits()).toBe(30);
    const { body: job } = await start({ type: 'page', key: product.id, language: 'bn', notes: 'Mention Eid' }).expect(202);
    expect(job).toMatchObject({ status: 'queued', credits: 20, result: null });
    expect(await credits()).toBe(10);
    // The editor finds the job again after the seller leaves and comes back.
    expect((await h.as(seller, 'get', `/pages/${product.id}`).expect(200)).body.aiJobId).toBe(job.id);
    await drain();

    const done = (await h.as(seller, 'get', `/ai/jobs/${job.id}`).expect(200)).body;
    expect(done.status).toBe('done');
    const { spec } = done.result;
    expect(spec.sections[0].type).toBe('hero');
    expect(spec.sections.at(-1).type).toBe('order');
    expect(done.images[spec.sections[0].props.imageId]).toBeDefined();
    await h.as(seller, 'post', `/pages/${product.id}/publish`).send({ spec }).expect(201);
    expect(model.asked.map((a) => a.task)).toEqual(['brief', 'page', 'check']);
    expect(model.asked[1]!.text).toContain('<seller>Mention Eid</seller>');

    await h.as(seller, 'post', `/ai/jobs/${job.id}/used`).expect(200);
    expect((await h.as(seller, 'get', `/pages/${product.id}`).expect(200)).body.aiJobId).toBeNull();
    // Nothing is published or changed without the seller, and each call is logged with its shop.
    expect(await h.prisma.aiCall.count({ where: { shopId: seller.shopId, jobId: job.id } })).toBe(3);
  });

  it('repairs a plan that could not sell, and keeps photos that exist only', async () => {
    const words = { heading: 'x'.repeat(300), text: 'y' };
    model.answers.set('page', () => ({
      theme: { palette: 'plum', font: 'elegant', corners: 'round' },
      sections: [
        { type: 'order', variant: 'card', heading: 'A' },
        { type: 'hero', variant: 'cover', ...words, button: 'Go', photo: 9 },
        { type: 'order', variant: 'card', heading: 'B' },
      ],
      seoTitle: 'T',
      seoDescription: 'D',
    }));
    const { result } = await finish({ type: 'page', key: product.id, language: 'en' });
    expect(result.spec.sections.map((s: { type: string }) => s.type)).toEqual(['hero', 'order']);
    expect(result.spec.sections[0].props.imageId).toBeNull();
    expect(result.spec.sections[0].props.heading.length).toBeLessThanOrEqual(120);
    await h.as(seller, 'post', `/pages/${product.id}/publish`).send({ spec: result.spec }).expect(201);
  });

  it('gives credits back when the AI fails, and explains it', async () => {
    let calls = 0;
    model.answers.set('page', () => {
      calls++;
      throw new AiError('Busy.', true);
    });
    const busy = await finish({ type: 'page', key: product.id, language: 'en' });
    expect(busy).toMatchObject({ status: 'failed', error: 'Busy.' });
    expect(calls).toBe(3);
    expect(await credits()).toBe(30);

    model.answers.set('brief', () => ({ ...allowed, allowed: false, notAllowedReason: 'Cigarettes are not allowed.' }));
    await h.prisma.product.updateMany({ data: { brief: undefined, briefKey: null } });
    const refused = await finish({ type: 'posts', productId: product.id, languages: ['en'] });
    expect(refused.error).toContain('Cigarettes are not allowed.');
    expect(await credits()).toBe(30);
    const { body } = await h.as(seller, 'get', '/ai').expect(200);
    expect(body.history.map((x: { delta: number }) => x.delta)).toEqual([15, -15, 20, -20, 30]);
  });

  it('takes credits once for a double click, and never more than there are', async () => {
    const twice = { requestId: randomUUID(), type: 'page', key: product.id, language: 'en' };
    const [a, b] = await Promise.all([start(twice), start(twice)]);
    expect([a.status, b.status]).toEqual([202, 202]);
    expect(a.body.id).toBe(b.body.id);
    expect(await credits()).toBe(10);
    const many = await Promise.all(Array.from({ length: 6 }, () => start({ type: 'scene', imageId: 'x', scene: 'home' })));
    expect(many.every((r) => r.status === 400)).toBe(true);
    const { id } = await upload();
    const rush = await Promise.all(Array.from({ length: 5 }, () => start({ type: 'scene', imageId: id, scene: 'home' })));
    expect(rush.map((r) => r.status).sort()).toEqual([202, 202, 202, 403, 403]);
    expect(rush.find((r) => r.status === 403)!.body.error).toBe('no_credits');
    expect(await credits()).toBe(1);
  });

  it('uses the credits that expire first, and drops them when they do', async () => {
    const service = h.app.get(CreditsService);
    await h.prisma.$transaction((tx) => service.grant(tx, seller.shopId, 'topup', 100, new Date(Date.now() + 90 * DAY)));
    await finish({ type: 'page', key: product.id, language: 'en' });
    const left = async () => (await h.as(seller, 'get', '/ai').expect(200)).body.grants.map((g: { kind: string; remaining: number }) => [g.kind, g.remaining]);
    expect(await left()).toEqual([['trial', 10], ['topup', 100]]);
    await h.prisma.creditGrant.updateMany({ where: { kind: 'trial', shopId: seller.shopId }, data: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await credits()).toBe(100);
    expect(await service.expire()).toBe(1);
    const { body } = await h.as(seller, 'get', '/ai').expect(200);
    expect(body.history[0]).toMatchObject({ delta: -10, reason: 'expired' });
  });

  it('makes a post set with three pictures, real links and the right price', async () => {
    const job = await finish({ type: 'posts', productId: product.id, languages: ['bn', 'en'] });
    expect(job.status).toBe('done');
    const post = (await h.as(seller, 'get', `/posts/${job.result.postId}`).expect(200)).body;
    expect(post.captions).toHaveLength(6);
    expect(post.images.map((i: { design: { design: string } }) => i.design.design)).toEqual(['photo', 'offer', 'points']);
    expect(post.images[0]).toMatchObject({ width: 1080, height: 1350 });
    expect(post.caption).toContain(post.link);
    expect(post.link).toMatch(new RegExp(`^http://rupkotha.localhost:3001/p/${product.slug}\\?ref=\\w+$`));
    expect(post.caption).toContain('৳১,৫০০');
    expect(post.warnings).toEqual([]);

    // Changing a word redraws the picture without credits.
    const before = await credits();
    const changed = await h.as(seller, 'put', `/posts/${post.id}/images/${post.images[1].id}`).send({ design: 'offer', headline: 'ঈদ অফার' }).expect(200);
    expect(changed.body.images[1]).toMatchObject({ design: { headline: 'ঈদ অফার' } });
    expect(changed.body.images[1].id).not.toBe(post.images[1].id);
    expect(await credits()).toBe(before);

    const risky = await h.as(seller, 'patch', `/posts/${post.id}`).send({ caption: '100% guarantee! মাত্র ৯৯৯ টাকা' }).expect(200);
    expect(risky.body.warnings.map((w: { quote: string }) => w.quote)).toEqual(['100% guarantee', '৯৯৯ টাকা']);
    const first = post.images[0].id;
    await h.as(seller, 'patch', `/posts/${post.id}`).send({ imageIds: [first] }).expect(200);
    await h.as(seller, 'delete', `/posts/${post.id}`).expect(200);
  });

  it('reads a product once, and again only after it changed', async () => {
    await h.setPlan(seller, 'starter');
    await h.prisma.$transaction((tx) => h.app.get(CreditsService).grant(tx, seller.shopId, 'gift', 100, null));
    await finish({ type: 'page', key: product.id, language: 'en' });
    await finish({ type: 'posts', productId: product.id, languages: ['en'] });
    expect(model.asked.filter((a) => a.task === 'brief')).toHaveLength(1);
    await h.as(seller, 'patch', `/products/${product.id}`).send({ price: 140000 }).expect(200);
    await finish({ type: 'posts', productId: product.id, languages: ['en'] });
    expect(model.asked.filter((a) => a.task === 'brief')).toHaveLength(2);
  });

  it('rewrites one section and keeps its photo, layout and place', async () => {
    const image = await upload();
    const section = { id: 'abc', type: 'hero', variant: 'cover', hidden: false, props: { heading: 'Old', text: '', button: '', imageId: image.id } };
    const { result } = await finish({ type: 'section', key: product.id, section, language: 'en' });
    expect(result.section).toMatchObject({ id: 'abc', variant: 'cover', props: { imageId: image.id, heading: 'Red Saree' } });
    await start({ type: 'section', key: product.id, section: { ...section, type: 'reviews', variant: 'cards', props: {} }, language: 'en' }).expect(400);
  });

  it('writes a description for a product that is not saved yet', async () => {
    const { result } = await finish({ type: 'rewrite', what: 'description', name: 'Clay Mug', language: 'en' });
    expect(result.text).toContain('Clay Mug');
    const nothing = await finish({ type: 'rewrite', what: 'description', language: 'en' });
    expect(nothing.status).toBe('failed');
    expect(await credits()).toBe(29);
  });

  it('cuts a product out of a plain background, and says so when the background is busy', async () => {
    const images = h.app.get(ImageProvider);
    const cut = await sharp(await images.cutout(await photo())).metadata();
    expect(cut.hasAlpha).toBe(true);
    expect(Math.abs(cut.width! - 400)).toBeLessThan(12);
    expect(Math.abs(cut.height! - 500)).toBeLessThan(12);
    const noise = await sharp({ create: { width: 600, height: 600, channels: 3, background: '#808080', noise: { type: 'gaussian', mean: 128, sigma: 90 } } }).jpeg().toBuffer();
    await expect(images.cutout(noise)).rejects.toThrow('busy background');

    const { id } = await upload();
    const job = await finish({ type: 'cutout', imageId: id });
    expect(job.result.image).toMatchObject({ width: 1200, height: 1200 });
    expect((await finish({ type: 'scene', imageId: id, scene: 'festive' })).status).toBe('done');
  });

  it('stops at the spending limit and on plans without AI', async () => {
    await h.prisma.aiCall.create({ data: { shopId: seller.shopId, task: 'page', model: 'x', costMicros: 26_000_000 } });
    expect((await start({ type: 'page', key: product.id, language: 'en' }).expect(503)).body.error).toBe('ai_paused');
    expect(await credits()).toBe(30);
    await h.setPlan(rival, 'basic');
    expect((await start({ type: 'page', key: 'home', language: 'en' }, rival).expect(403)).body.error).toBe('plan_limit');
    // Posts by hand are part of every plan.
    const own = await h.newProduct(rival);
    const post = await h.as(rival, 'post', '/posts').send({ productId: own.id }).expect(201);
    expect(post.body.caption).toContain('?ref=');
  });

  it('finds jobs that were lost', async () => {
    const { body: job } = await start({ type: 'page', key: product.id, language: 'en' }).expect(202);
    await h.prisma.aiJob.update({ where: { id: job.id }, data: { status: 'running', attempts: 1, startedAt: new Date(Date.now() - 11 * 60_000) } });
    await h.app.get(AiService).sweep();
    await drain();
    expect((await h.as(seller, 'get', `/ai/jobs/${job.id}`).expect(200)).body.status).toBe('done');
  });

  it('keeps jobs, posts and photos private', async () => {
    const { body: job } = await start({ type: 'page', key: product.id, language: 'en' }).expect(202);
    const post = (await h.as(seller, 'post', '/posts').send({ productId: product.id }).expect(201)).body;
    await h.expectPrivate(seller, rival, [
      ['get', '/ai'],
      ['get', `/ai/jobs/${job.id}`],
      ['get', '/posts'],
      ['get', `/posts/${post.id}`],
      ['delete', `/posts/${post.id}`],
    ]);
    await h.as(rival, 'get', `/ai/jobs/${job.id}`).expect(404);
    await h.as(rival, 'get', `/posts/${post.id}`).expect(404);
    await start({ type: 'page', key: product.id, language: 'en' }, rival).expect(404);
    await h.as(rival, 'post', '/posts').send({ productId: product.id }).expect(404);
  });
});

const allowed = { summary: '', buyer: '', benefits: [], questions: [], facts: [], tone: '', palette: 'bottle', sceneIdea: '' };
