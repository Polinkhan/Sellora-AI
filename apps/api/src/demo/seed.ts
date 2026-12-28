/**
 * Builds the demo shop "Kolmi": two months of orders, posts, messages and visits, all counted back from now.
 *   pnpm demo
 * Run it again for a fresh copy. It only ever replaces its own shop, and only runs where nothing is really sent.
 */
process.env.RUN_JOBS = 'false';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { Prisma, type OrderStatus, type RiskLevel, type ShipmentStatus, type User } from '@sellora/db';
import {
  DISTRICTS,
  PLAN_FEATURES,
  VISIT_SOURCES,
  addDays,
  campaignMessage,
  deliveryCharge,
  discountAmount,
  dhakaDay,
  dhakaTime,
  formatTaka,
  pageSpecSchema,
  type Caption,
  type PageSpec,
  type Section,
} from '@sellora/shared';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from '../app.module';
import { ClosingService } from '../closing/closing.service';
import { hmac } from '../common/crypto';
import { encryptJson } from '../common/vault';
import { config } from '../config';
import { CouriersService } from '../couriers/couriers.service';
import { MediaService } from '../media/media.service';
import { ChannelsService } from '../meta/channels.service';
import { PagesService } from '../pages/pages.service';
import { PostsService } from '../posts/posts.service';
import { PrismaService } from '../prisma/prisma.service';
import { CategoriesService } from '../products/categories.service';
import { ProductsService } from '../products/products.service';
import { shortName } from '../reviews/reviews.service';
import { CATEGORIES, CHATS, COMMENTS, FIRST, INVITED, LAST, OWNER, PLACES, PLANNED, PRODUCTS, PRODUCT_REVIEWS, PUBLISHED, REVIEWS, SCHEDULED, SHOP, STAFF } from './data';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const DAYS = 62;
const NOW = Date.now();
const TODAY = dhakaDay(NOW);
const PHOTOS = join(__dirname, '..', '..', 'demo', 'photos');

/** The same shop every time, apart from the dates. */
let state = 20261226;
const random = () => {
  state = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (from: number, to: number) => from + Math.floor(random() * (to - from + 1));
const chance = (p: number) => random() < p;
const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)]!;
function weighted<T>(list: readonly T[], weight: (x: T) => number): T {
  let at = random() * list.reduce((n, x) => n + weight(x), 0);
  return list.find((x) => (at -= weight(x)) < 0) ?? list[list.length - 1]!;
}
const id = () => `c${randomBytes(12).toString('hex')}`;
/** Never later than now. */
const past = (ms: number) => new Date(Math.min(ms, NOW - MINUTE));
/** 013000xxxxx is not in use. */
const buyerPhone = (n: number) => `013000${String(10_000 + n * 7).padStart(5, '0')}`;

/** Buyers order in the evening, after work and dinner. */
const HOURS = [4, 2, 1, 0, 0, 0, 1, 2, 4, 6, 8, 9, 9, 8, 8, 8, 9, 10, 12, 15, 19, 21, 16, 9];

function refuseUnlessSafe() {
  const { NODE_ENV, DATABASE_URL, SMS_PROVIDER, META_PROVIDER, PAYMENTS_PROVIDER, MEDIA_STORAGE } = config();
  const host = new URL(DATABASE_URL).hostname;
  if (NODE_ENV === 'production' || !['localhost', '127.0.0.1', '[::1]'].includes(host)) throw new Error('The demo shop is only for your own computer.');
  if (SMS_PROVIDER !== 'console' || META_PROVIDER === 'live' || PAYMENTS_PROVIDER === 'sslcommerz' || MEDIA_STORAGE !== 'local') throw new Error('The demo shop has made-up phone numbers, so it only runs with the test SMS, Facebook, payments and storage.');
}

type Buyer = { id: string; phone: string; name: string; district: string; area: string; address: string; first: number; offersAt: Date | null; orders: number; delivered: number; returned: number };

async function main() {
  refuseUnlessSafe();
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    await build(app.get(PrismaService), {
      closing: app.get(ClosingService),
      media: app.get(MediaService),
      categories: app.get(CategoriesService),
      products: app.get(ProductsService),
      pages: app.get(PagesService),
      posts: app.get(PostsService),
      channels: app.get(ChannelsService),
      couriers: app.get(CouriersService),
    });
  } finally {
    await app.close();
  }
}

type Services = { closing: ClosingService; media: MediaService; categories: CategoriesService; products: ProductsService; pages: PagesService; posts: PostsService; channels: ChannelsService; couriers: CouriersService };

async function removeOld(prisma: PrismaService, closing: ClosingService) {
  const old = await prisma.shop.findUnique({ where: { subdomain: SHOP.subdomain }, include: { members: { include: { user: true } } } });
  if (!old) return;
  if (!old.members.some((m) => m.role === 'owner' && m.user.phone === OWNER.phone)) throw new Error(`Someone else's shop is at ${SHOP.subdomain}. Nothing was changed.`);
  await prisma.payment.deleteMany({ where: { shopId: old.id } });
  await prisma.shop.update({ where: { id: old.id }, data: { deleteAt: new Date(NOW - MINUTE) } });
  await closing.erase(old.id);
}

async function build(prisma: PrismaService, s: Services) {
  const say = (text: string) => console.log(`  ${text}`);
  console.log('\nBuilding the demo shop…');
  await removeOld(prisma, s.closing);
  // Rehearsing uses up the sign-in codes of these made-up numbers, so a new shop starts with a clean count.
  await prisma.otpCode.deleteMany({ where: { phone: { in: [OWNER, ...STAFF].map((p) => p.phone) }, purpose: 'login' } });

  /* The shop and its people */

  const person = (p: { phone: string; name: string }) => prisma.user.upsert({ where: { phone: p.phone }, create: { phone: p.phone, name: p.name, language: 'en', sellerType: 'existing' }, update: { name: p.name, language: 'en' } });
  const owner: User = await person(OWNER);
  const started = new Date(NOW - 75 * DAY);
  const [periodStart, periodEnd] = [new Date(NOW - 11 * DAY), new Date(NOW + 19 * DAY)];
  const { name, subdomain, about, address, returnPolicy, advanceText } = SHOP;
  const shop = await prisma.shop.create({
    data: {
      name, subdomain, about, address, returnPolicy, advanceText,
      category: 'clothing', defaultLanguage: 'en', contactPhone: OWNER.phone, whatsappNumber: OWNER.phone,
      deliveryInside: 7000, deliveryOutside: 13_000, freeDeliveryMin: 500_000, createdAt: started,
      members: { create: { userId: owner.id, role: 'owner', createdAt: started } },
      subscription: { create: { plan: 'pro', status: 'active', cycle: 'monthly', periodStart, periodEnd, paid: PLAN_FEATURES.pro.monthly, creditsUntil: periodEnd } },
    },
  });
  const shopId = shop.id;
  for (const p of STAFF) await prisma.shopMember.create({ data: { shopId, userId: (await person(p)).id, role: p.role } });
  await prisma.shopInvite.create({ data: { shopId, phone: INVITED, role: 'order_handler', invitedById: owner.id, expiresAt: new Date(NOW + 6 * DAY) } });
  await prisma.payment.createMany({
    data: [
      { shopId, kind: 'subscription', status: 'paid', amount: PLAN_FEATURES.pro.monthly, plan: 'pro', cycle: 'monthly', periodStart: new Date(NOW - 41 * DAY), periodEnd: periodStart, method: 'bKash', reference: `DEMO-${id()}`, createdById: owner.id, paidAt: new Date(NOW - 41 * DAY), createdAt: new Date(NOW - 41 * DAY) },
      { shopId, kind: 'subscription', status: 'paid', amount: PLAN_FEATURES.pro.monthly, plan: 'pro', cycle: 'monthly', periodStart, periodEnd, method: 'bKash', reference: `DEMO-${id()}`, createdById: owner.id, paidAt: periodStart, createdAt: periodStart },
    ],
  });
  const used = [15, 20, 15, 15, 45, 20, 1, 3, 15, 1];
  await prisma.creditGrant.create({ data: { shopId, kind: 'monthly', amount: 1000, remaining: 1000 - used.reduce((a, b) => a + b, 0), expiresAt: periodEnd, createdAt: periodStart } });
  await prisma.creditLedger.createMany({
    data: [{ shopId, delta: 1000, reason: 'monthly_grant', createdAt: periodStart }, ...used.map((n, i) => ({ shopId, delta: -n, reason: 'ai_job', createdAt: new Date(periodStart.getTime() + (i + 1) * 22 * HOUR) }))],
  });
  await prisma.smsUsage.create({ data: { shopId, month: TODAY.slice(0, 7), used: 38 } });
  await prisma.block.createMany({ data: [{ shopId, kind: 'phone', value: '01300009901', note: 'Refused three parcels' }, { shopId, kind: 'phone', value: '01300009902', note: 'Prank orders' }] });
  say('The shop, its people and its plan');

  /* Products */

  const categoryIds = new Map<string, string>();
  for (const [position, category] of CATEGORIES.entries()) categoryIds.set(category, (await prisma.category.create({ data: { shopId, name: category, position, slug: category.toLowerCase().replace(/[^a-z]+/g, '-') } })).id);
  const photo = async (file: string) => (await s.media.save(shopId, readFileSync(join(PHOTOS, `${file}.jpg`)), 'upload')).id;
  const items = await Promise.all(
    PRODUCTS.map(async (p) => ({ ...p, imageIds: await Promise.all(p.photos.map(photo)) })),
  );
  const made = new Map<string, { id: string; slug: string; name: string; price: number; cost: number | null; weight: number; imageIds: string[]; variants: { id: string; name: string; stock: number | null }[] }>();
  // The first ones are made last, so they open the shop.
  for (const [i, p] of [...items].reverse().entries()) {
    const { id: productId } = await s.products.create(shopId, owner, {
      name: p.name, description: p.text, price: p.price * 100, comparePrice: p.compare ? p.compare * 100 : null, cost: p.cost ? p.cost * 100 : null, stock: p.stock ?? null, status: p.status ?? 'active',
      categoryId: categoryIds.get(p.category)!, imageIds: p.imageIds, variants: (p.options ?? []).map(([option, stock]) => ({ name: option, price: null, stock })),
    });
    const row = await prisma.product.update({ where: { id: productId }, data: { createdAt: new Date(started.getTime() + i * HOUR) }, include: { variants: true } });
    made.set(p.key, { id: row.id, slug: row.slug, name: row.name, price: row.price, cost: row.cost, weight: p.weight, imageIds: p.imageIds, variants: row.variants });
  }
  const product = (key: string) => made.get(key)!;
  const selling = [...made.values()].filter((p) => p.weight > 0);
  say(`${made.size} products with photos`);

  /* Pages */

  const page = (sections: Omit<Section, 'id' | 'hidden'>[], theme: PageSpec['theme'], description: string): PageSpec =>
    pageSpecSchema.parse({ version: 1, theme, sections: sections.map((x, i) => ({ ...x, id: `demo-${i + 1}`, hidden: false })), seo: { title: '', description, imageId: null } });
  await s.pages.publish(shopId, owner, 'home', page([
    { type: 'hero', variant: 'cover', props: { heading: 'Made by hand, one stitch at a time', text: 'Sarees, shawls and jewellery from the weavers and embroiderers of Bangladesh. Pay when it reaches you.', button: 'See products', imageId: product('shawl-red').imageIds[0]! } },
    { type: 'products', variant: 'grid', props: { heading: 'New in the shop' } },
    { type: 'text', variant: 'image', props: { heading: 'From the loom to your door', text: 'We visit every workshop ourselves. The weaver sets the price of the work, and we pay when the piece is finished, not when it is sold.\n\nThat is why no two pieces are quite the same, and why each one is worth keeping.', imageId: product('jamdani').imageIds[1]! } },
    { type: 'benefits', variant: 'columns', props: { heading: 'Shopping with us', items: [{ title: 'Cash on delivery', text: 'Pay when the parcel is in your hands.' }, { title: 'Open it first', text: 'Check the piece in front of the rider.' }, { title: 'All 64 districts', text: 'Free delivery from ৳5,000.' }] } },
    { type: 'reviews', variant: 'cards', props: { heading: 'What buyers say', items: REVIEWS } },
    { type: 'faq', variant: 'list', props: { heading: 'Questions', items: [{ question: 'How long does delivery take?', answer: 'One to two days in Dhaka city, two to four days everywhere else.' }, { question: 'Can I exchange it?', answer: 'Yes, within 3 days, as long as it has not been worn or washed.' }, { question: 'Do I pay in advance?', answer: 'No. You pay in cash when the parcel arrives.' }] } },
    { type: 'promise', variant: 'band', props: { heading: 'Not right? Give it back at the door.', text: returnPolicy } },
  ] as Omit<Section, 'id' | 'hidden'>[], { palette: 'plum', font: 'elegant', corners: 'soft' }, about));

  const sell = (key: string, heading: string, text: string, why: [string, string][], faq: [string, string][]) => {
    const p = product(key);
    return s.pages.publish(shopId, owner, p.id, page([
      { type: 'hero', variant: 'split', props: { heading, text, button: 'Order now', imageId: null } },
      { type: 'benefits', variant: 'columns', props: { heading: 'Why you will love it', items: why.map(([title, words]) => ({ title, text: words })) } },
      ...(p.imageIds.length > 1 ? [{ type: 'gallery', variant: 'grid', props: { heading: 'A closer look', imageIds: p.imageIds } }] : []),
      { type: 'reviews', variant: 'cards', props: { heading: 'What buyers say', items: REVIEWS } },
      { type: 'faq', variant: 'list', props: { heading: 'Questions', items: faq.map(([question, answer]) => ({ question, answer })) } },
      { type: 'order', variant: 'card', props: { heading: 'Order now, pay when it arrives' } },
    ] as Omit<Section, 'id' | 'hidden'>[], null, text));
  };
  await sell('shawl-red', 'A whole garden, stitched by hand', 'Red and rose flowers on soft black wool. Warm enough for the coldest night, and lovely enough for a wedding.', [['Real hand embroidery', 'Look at the back: you can see every knot.'], ['Pure soft wool', 'Warm without being heavy.'], ['Large size', '80 by 200 cm, enough to wrap twice.']], [['How do I wash it?', 'Dry clean only, so the colours stay bright.'], ['Is it good as a gift?', 'Yes. It comes folded in a gift box.']]);
  await sell('jhumka-pearl', 'The jhumka everyone asks about', 'Blue enamel bells with rows of small pearls, finished by hand.', [['Light on the ear', 'You can wear it from morning to midnight.'], ['Gold plated brass', 'Keep it dry and it stays bright.'], ['Gift box included', 'Ready to give.']], [['Will it hurt my ears?', 'No. Each one weighs about as much as a coin.'], ['Is it real gold?', 'It is brass with gold plating.']]);
  say('A front page and two product pages');

  /* Channels and couriers, all pretend */

  await s.channels.connectWhatsapp(shopId, owner, { code: 'demo', phoneNumberId: `demo-${shopId}`, businessId: `demo-${shopId}` });
  const whatsapp = await prisma.channel.findFirstOrThrow({ where: { shopId, kind: 'whatsapp' } });
  await prisma.channel.update({ where: { id: whatsapp.id }, data: { name, phone: '+880 1700-000001', settings: { ask: 'all', confirmed: true, shipped: true, delivered: true } } });
  const facebook = await prisma.channel.create({ data: { shopId, kind: 'facebook', externalId: `demo-${shopId}`, name, credentials: encryptJson({ token: 'demo' }, shopId), settings: { comments: 'both', bot: true } } });
  await s.couriers.connect(shopId, owner, { provider: 'mock', credentials: { key: 'demo' } });

  /* Posts */

  const link = (slug: string, code: string) => `${config().STOREFRONT_ROOT_DOMAIN.startsWith('localhost') ? 'http' : 'https'}://${subdomain}.${config().STOREFRONT_ROOT_DOMAIN}/p/${slug}?ref=${code}`;
  const post = async (p: (typeof PUBLISHED)[number], data: Partial<Prisma.PostUncheckedCreateInput>) => {
    const { id: productId, slug, price } = product(p.product);
    const code = randomBytes(5).toString('hex').slice(0, 7);
    const words = p.text.replace('{price}', formatTaka(price, p.language)).replace('{link}', link(slug, code));
    const { imageId, design } = await s.posts.draw(shopId, productId, { design: p.design, headline: p.headline, points: p.points ?? [], photoId: null }, p.language);
    const captions: Caption[] = [{ tone: 'friendly', language: p.language, text: words }];
    return prisma.post.create({ data: { shopId, productId, code, caption: words, captions, imageIds: [imageId], designs: { [imageId]: design }, idea: p.idea ?? '', createdById: owner.id, ...data } });
  };
  const at = (p: { daysAgo: number; hour: number }) => dhakaTime(addDays(TODAY, -p.daysAgo), p.hour);
  const posts = await Promise.all(PUBLISHED.map((p, i) => post(p, { status: 'published', channelId: facebook.id, publishedAt: at(p), scheduledAt: at(p), createdAt: new Date(at(p).getTime() - 5 * HOUR), externalId: `demo-${shopId}_${i}`, permalink: null, visits: between(260, 420) + p.daysAgo * 9 })));
  await Promise.all(SCHEDULED.map((p) => post(p, { status: 'scheduled', channelId: facebook.id, plannedAt: at(p), scheduledAt: at(p) })));
  await Promise.all(PLANNED.map((p) => post(p, { plannedAt: at(p) })));
  await prisma.comment.createMany({ data: COMMENTS.map((c, i) => ({ shopId, postId: posts[c.post]!.id, externalId: `demo-${shopId}-${i}`, fromId: `demo-${i}`, name: c.name, text: c.text, status: c.status, createdAt: new Date(NOW - c.hoursAgo * HOUR) })) });
  say(`${PUBLISHED.length + SCHEDULED.length + PLANNED.length} Facebook posts with pictures`);

  /* Orders */

  const known = new Set<string>(DISTRICTS.map((d) => d.id));
  const buyers: Buyer[] = [];
  const newBuyer = (when: number): Buyer => {
    const [district, , areas] = weighted(PLACES, (p) => p[1]);
    if (!known.has(district)) throw new Error(`Unknown district ${district}`);
    const buyer: Buyer = { id: id(), phone: buyerPhone(buyers.length), name: `${pick(FIRST)} ${pick(LAST)}`, district, area: pick(areas), address: `House ${between(1, 90)}, Road ${between(1, 18)}`, first: when, offersAt: chance(0.45) ? new Date(when) : null, orders: 0, delivered: 0, returned: 0 };
    buyers.push(buyer);
    return buyer;
  };

  /* Promo codes */
  const codes = [
    { id: id(), code: 'KOLMI10', kind: 'percent' as const, value: 10, minSubtotal: 150_000, from: NOW - 30 * DAY, often: 0.16 },
    { id: id(), code: 'FREEDEL', kind: 'delivery' as const, value: 0, minSubtotal: 200_000, from: NOW - 14 * DAY, often: 0.14 },
  ].map((c) => ({ ...c, buyers: new Set<string>() }));
  await prisma.discount.createMany({
    data: [
      ...codes.map(({ buyers: _buyers, often: _often, from, ...c }) => ({ ...c, shopId, createdAt: new Date(from), endsAt: c.kind === 'delivery' ? dhakaTime(addDays(TODAY, 8), 0) : null })),
      { shopId, code: 'BIJOY16', kind: 'amount' as const, value: 16_000, minSubtotal: 100_000, maxUses: 50, active: false, createdAt: new Date(NOW - 40 * DAY) },
    ],
  });

  const orders: Prisma.OrderCreateManyInput[] = [];
  const lines: Prisma.OrderItemCreateManyInput[] = [];
  const events: Prisma.OrderEventCreateManyInput[] = [];
  const shipments: Prisma.ShipmentCreateManyInput[] = [];
  let number = shop.lastOrderNumber;

  /* Offers on WhatsApp, to buyers who asked for them */
  const offers = [
    { id: id(), kind: 'new' as const, at: dhakaTime(addDays(TODAY, -24), 17), key: 'kantha', text: '', most: 70 },
    { id: id(), kind: 'offer' as const, at: dhakaTime(addDays(TODAY, -9), 17), key: 'shawl-red', text: 'the Red Garden shawl is now ৳3,450 instead of ৳4,200', most: 130 },
  ];
  const asked = (o: (typeof offers)[number]) => buyers.filter((b) => b.offersAt && b.first < +o.at).slice(-o.most);

  const times: number[] = [];
  for (let ago = DAYS; ago >= 0; ago--) {
    const day = addDays(TODAY, -ago);
    const friday = new Date(`${day}T00:00:00Z`).getUTCDay() === 5;
    const growth = 1 - ago / DAYS;
    const count = ago === 0 ? 14 : Math.round((4 + growth * 8) * (friday ? 1.3 : 1) * (0.8 + random() * 0.45));
    for (let n = 0; n < count; n++) {
      const start = dhakaTime(day, 0).getTime();
      let t = start + weighted(HOURS.map((w, h) => [h, w] as const), (x) => x[1])[0] * HOUR + random() * HOUR;
      if (t > NOW - 2 * MINUTE) t = start + random() * (NOW - 2 * MINUTE - start);
      times.push(t);
    }
  }
  times.sort((a, b) => a - b);

  for (const [index, t] of times.entries()) {
    const age = (NOW - t) / DAY;
    const fromEnd = times.length - 1 - index;
    const offer = offers.find((o) => t > +o.at && t < +o.at + 4 * DAY && chance(0.3));
    const again = buyers.length > 40 && chance(0.24);
    const buyer = offer ? pick(asked(offer)) : again ? pick(buyers.slice(0, -5)) : newBuyer(t);

    // A post sells its own product, most of all in its first days.
    const live = PUBLISHED.map((p, i) => ({ p, row: posts[i]!, since: (t - at(p).getTime()) / DAY })).filter((x) => x.since > 0 && x.since < 9);
    const via = !offer && live.length && chance(0.42) ? weighted(live, (x) => 1 / (1 + x.since)) : null;
    const chosen = [via ? product(via.p.product) : offer && chance(0.6) ? product(offer.key) : weighted(selling, (p) => p.weight)];
    if (chance(0.2)) {
      const more = weighted(selling, (p) => p.weight);
      if (more !== chosen[0]) chosen.push(more);
    }

    // How far it got. The newest ones are still on the desk.
    let status: OrderStatus;
    if (fromEnd < 7) status = 'new';
    else if (fromEnd < 13) status = 'confirmed';
    else if (fromEnd < 18) status = 'packed';
    else if (age < 2.2) status = chance(0.9) ? 'shipped' : 'cancelled';
    else if (age < 4) status = chance(0.45) ? 'shipped' : chance(0.9) ? 'delivered' : 'returned';
    else status = weighted([['delivered', 85], ['returned', buyer.district === 'dhaka-city' ? 5 : 11], ['cancelled', 7]] as const, (x) => x[1])[0];

    const source = via || offer ? 'storefront' : weighted([['storefront', 74], ['messenger', 15], ['manual', 11]] as const, (x) => x[1])[0];
    let [riskLevel, riskFlags]: [RiskLevel, string[]] = ['low', []];
    if (status === 'returned' || status === 'cancelled') [riskLevel, riskFlags] = chance(0.5) ? ['medium', ['mixed_elsewhere']] : ['low', []];
    if (fromEnd === 2) [riskLevel, riskFlags] = ['high', ['refused_elsewhere', 'rushed']];
    if (fromEnd === 5) [riskLevel, riskFlags] = ['medium', ['duplicate']];

    const orderId = id();
    let subtotal = 0;
    for (const p of chosen) {
      const option = p.variants.length ? weighted(p.variants, (v) => (v.stock ?? 5) + 2) : null;
      const quantity = chance(0.1) ? 2 : 1;
      subtotal += p.price * quantity;
      lines.push({ shopId, orderId, productId: p.id, variantId: option?.id ?? null, name: p.name, variantName: option?.name ?? null, unitPrice: p.price, unitCost: p.cost, quantity });
    }
    const charge = deliveryCharge(shop, buyer.district, subtotal);
    const promo = source === 'storefront' ? codes.find((c) => t > c.from && subtotal >= c.minSubtotal && !c.buyers.has(buyer.phone) && chance(c.often)) : undefined;
    const discount = promo ? discountAmount(promo, subtotal, charge) : 0;
    if (promo) promo.buyers.add(buyer.phone);
    const total = subtotal + charge - discount;
    const advancePaid = subtotal > 700_000 && status !== 'new' ? 50_000 : 0;

    const steps: [OrderStatus, number][] = [['new', t]];
    const step = (to: OrderStatus, hours: number) => steps.push([to, past(steps[steps.length - 1]![1] + hours * HOUR).getTime()]);
    if (status === 'cancelled') step('cancelled', 1 + random() * 6);
    else if (status !== 'new') {
      step('confirmed', 0.3 + random() * 3);
      if (status !== 'confirmed') step('packed', 2 + random() * 6);
      if (['shipped', 'delivered', 'returned'].includes(status)) step('shipped', 3 + random() * 10);
      if (status === 'delivered') step('delivered', 20 + random() * 40);
      if (status === 'returned') step('returned', 60 + random() * 50);
    }
    for (const [to, when] of steps) {
      const byStaff = to !== 'new' && to !== 'delivered' && to !== 'returned';
      events.push({ shopId, orderId, status: to, note: to === 'cancelled' ? pick(['Buyer changed their mind', 'Phone was off', 'Ordered twice']) : '', actorId: byStaff ? owner.id : null, handledAt: new Date(when), createdAt: new Date(when) });
    }
    const shipped = steps.find(([to]) => to === 'shipped')?.[1];
    if (shipped) {
      const provider = chance(0.65) ? ('steadfast' as const) : ('pathao' as const);
      const code = `${provider === 'steadfast' ? 'SF' : 'PT'}${randomBytes(4).toString('hex').toUpperCase()}`;
      const parcel: ShipmentStatus = status === 'shipped' ? 'in_transit' : status === 'delivered' ? 'delivered' : 'returned';
      shipments.push({ shopId, orderId, provider, status: parcel, consignmentId: code, trackingCode: code, cod: total - advancePaid, weight: 500, charge: buyer.district === 'dhaka-city' ? 6000 : 12_000, courierStatus: parcel, bookedById: owner.id, createdAt: new Date(shipped), updatedAt: new Date(steps[steps.length - 1]![1]) });
    }
    orders.push({ id: orderId, shopId, number: ++number, customerId: buyer.id, status, source, postId: via?.row.id ?? null, campaignId: offer?.id ?? null, name: buyer.name, phone: buyer.phone, address: buyer.address, area: buyer.area, district: buyer.district, note: chance(0.08) ? pick(['Please call before coming', 'Gift, no price tag please', 'Deliver after 5 pm']) : '', subtotal, deliveryCharge: charge, discount, discountId: promo?.id ?? null, discountCode: promo?.code ?? null, total, advancePaid, riskLevel, riskFlags, createdAt: new Date(t), updatedAt: new Date(steps[steps.length - 1]![1]) });
    buyer.orders++;
    if (status === 'delivered') buyer.delivered++;
    if (status === 'returned') buyer.returned++;
  }

  /* What those offers did */

  const chats: Prisma.ConversationCreateManyInput[] = [];
  const messages: Prisma.MessageCreateManyInput[] = [];
  const chatOf = new Map<string, string>();
  const chatWith = (b: Buyer, when: Date) => {
    if (!chatOf.has(b.phone)) {
      chatOf.set(b.phone, id());
      chats.push({ id: chatOf.get(b.phone)!, shopId, kind: 'whatsapp', contact: b.phone, name: b.name, lastMessageAt: when, createdAt: when });
    }
    return chatOf.get(b.phone)!;
  };
  for (const o of offers) {
    const when = o.at;
    const people = asked(o);
    const p = product(o.key);
    const code = randomBytes(5).toString('hex').slice(0, 8);
    const campaignId = o.id;
    await prisma.campaign.create({ data: { id: campaignId, shopId, requestId: id(), code, kind: o.kind, status: 'done', productId: p.id, text: o.text, audience: { who: 'all', days: 60, boughtId: '' }, sendAt: when, startedAt: when, recipients: people.length, visits: Math.round(people.length * 0.47), createdById: owner.id, createdAt: new Date(when.getTime() - 2 * HOUR) } });
    const words = o.kind === 'new' ? `${p.name}, ${formatTaka(p.price)}` : o.text;
    for (const b of people) {
      const status = weighted([['read', 71], ['delivered', 24], ['failed', 3]] as const, (x) => x[1])[0];
      messages.push({ shopId, conversationId: chatWith(b, when), channelId: whatsapp.id, campaignId, outbound: true, status, type: 'template', body: campaignMessage(o.kind, 'en', [b.name.split(' ')[0]!, name, words, `${link(p.slug, code)}&utm_source=whatsapp`]), error: status === 'failed' ? "This number isn't on WhatsApp." : null, createdAt: when, updatedAt: when });
    }
  }
  const next = product('shawl-teal');
  await prisma.campaign.create({ data: { shopId, requestId: id(), code: randomBytes(5).toString('hex').slice(0, 8), kind: 'new', status: 'scheduled', productId: next.id, audience: { who: 'all', days: 60, boughtId: '' }, sendAt: dhakaTime(addDays(TODAY, 2), 18), createdById: owner.id } });

  await prisma.customer.createMany({ data: buyers.map((b) => ({ id: b.id, shopId, phone: b.phone, name: b.name, offersAt: b.offersAt, createdAt: new Date(b.first), updatedAt: new Date(b.first) })) });
  await prisma.order.createMany({ data: orders });
  await prisma.orderItem.createMany({ data: lines });
  await prisma.orderEvent.createMany({ data: events });
  await prisma.shipment.createMany({ data: shipments });
  await prisma.shop.update({ where: { id: shopId }, data: { lastOrderNumber: number } });
  // What the checks know about a phone number across all shops.
  const risky = orders[orders.length - 3]!.phone;
  for (const b of buyers.filter((x) => x.delivered + x.returned > 0 || x.phone === risky)) {
    const counts = b.phone === risky ? { delivered: 1, returned: 4 } : { delivered: Math.min(2, b.delivered), returned: Math.min(2, b.returned) };
    const phoneHash = hmac(config().PHONE_HASH_SECRET, b.phone);
    await prisma.deliveryHistory.upsert({ where: { phoneHash }, create: { phoneHash, ...counts }, update: counts });
  }
  say(`${orders.length} orders from ${buyers.length} buyers`);

  /* Reviews of what arrived. The newest two still wait for the seller. */

  const reviews: Prisma.ReviewCreateManyInput[] = [];
  for (const [key, said] of Object.entries(PRODUCT_REVIEWS)) {
    const { id: productId } = product(key);
    const arrived = orders.filter((o) => o.status === 'delivered' && lines.some((l) => l.orderId === o.id && l.productId === productId));
    for (const [i, [rating, text, reply = '']] of said.entries()) {
      const order = arrived.at(-1 - i * 2);
      if (!order || reviews.some((r) => r.orderId === order.id)) continue;
      reviews.push({ shopId, productId, orderId: order.id!, name: shortName(order.name), rating, text, reply, status: 'shown', createdAt: past(+order.updatedAt! + between(5, 40) * HOUR) });
    }
  }
  reviews.sort((a, b) => +b.createdAt! - +a.createdAt!);
  for (const r of reviews.filter((x) => !x.reply).slice(0, 2)) r.status = 'waiting';
  await prisma.review.createMany({ data: reviews });
  say(`${reviews.length} reviews and ${codes.length + 1} promo codes`);

  /* Messages */

  for (const [i, c] of CHATS.entries()) {
    const end = NOW - c.hoursAgo * HOUR;
    const conversationId = id();
    const inbound = c.lines.filter(([who]) => who === 'buyer').at(-1)!;
    chats.push({ id: conversationId, shopId, kind: c.kind, contact: c.kind === 'whatsapp' ? `01300008${String(100 + i)}` : `demo-person-${i}`, name: c.name, unread: c.unread, needsPerson: c.needsPerson ?? false, lastInboundAt: new Date(end - inbound[2] * MINUTE), lastMessageAt: new Date(end), createdAt: new Date(end - HOUR) });
    for (const [who, body, before] of c.lines) {
      const when = new Date(end - before * MINUTE);
      messages.push({ shopId, conversationId, channelId: c.kind === 'whatsapp' ? whatsapp.id : facebook.id, outbound: who !== 'buyer', status: who === 'buyer' ? 'received' : 'read', body, sentById: who === 'shop' ? owner.id : null, createdAt: when, updatedAt: when });
    }
  }
  // One buyer who confirmed an order with the button.
  const answered = orders.filter((o) => o.status === 'confirmed' && o.source === 'storefront').at(-1);
  const byButton = answered && buyers.find((b) => b.id === answered.customerId);
  if (answered && byButton) {
    const item = lines.find((l) => l.orderId === answered.id)!;
    const when = +answered.createdAt!;
    const conversationId = chatWith(byButton, new Date(when));
    const said = [
      [true, `Hello ${byButton.name}, thank you for ordering from ${name}. Order #${answered.number}: ${item.name}. You pay ${formatTaka(answered.total)} when it arrives. Please confirm, so we can send it.`],
      [false, 'Confirm order'],
      [true, `Thank you. Your order #${answered.number} is confirmed.`],
    ] as const;
    for (const [n, [outbound, body]] of said.entries()) messages.push({ shopId, conversationId, channelId: whatsapp.id, outbound, status: outbound ? 'read' : 'received', type: n === 0 ? 'template' : n === 1 ? 'button' : 'text', body, orderId: answered.id, createdAt: past(when + n * MINUTE), updatedAt: past(when + n * MINUTE) });
    const chat = chats.find((c) => c.id === conversationId)!;
    chat.lastMessageAt = past(when + 2 * MINUTE);
    chat.lastInboundAt = past(when + MINUTE);
  }
  await prisma.conversation.createMany({ data: chats });
  await prisma.message.createMany({ data: messages });
  say(`${CHATS.length + 1} conversations and two WhatsApp campaigns`);

  /* Buyers who stopped halfway */

  const half: [string, string, string, number, boolean][] = [['Samia Haque', 'shawl-red', '', 0.4, false], ['Rakib Hossain', 'panjabi', 'XL', 2.1, false], ['', 'jhumka-pearl', '', 4.7, false], ['Tahmina Khan', 'jamdani', 'Olive', 22, true], ['Dipa Roy', 'nagra', '38', 31, false]];
  await prisma.incompleteOrder.createMany({
    data: half.map(([who, key, option, hours, called], i) => ({ shopId, phone: `01300007${String(100 + i)}`, name: who, items: [{ productId: product(key).id, variantId: product(key).variants.find((v) => v.name === option)?.id ?? null, quantity: 1 }], calledAt: called ? new Date(NOW - 20 * HOUR) : null, createdAt: new Date(NOW - hours * HOUR), updatedAt: new Date(NOW - hours * HOUR) })),
  });

  /* Visits. Enough of them that about one visitor in 25 orders. */

  const share: Record<(typeof VISIT_SOURCES)[number], number> = { facebook: 0.61, messenger: 0.08, whatsapp: 0.07, search: 0.09, other: 0.03, direct: 0.12 };
  const visits: Prisma.VisitsCreateManyInput[] = [];
  for (let ago = DAYS; ago >= 0; ago--) {
    const day = addDays(TODAY, -ago);
    const shopOrders = orders.filter((o) => o.source === 'storefront' && dhakaDay(+o.createdAt!) === day).length;
    const people = Math.round((shopOrders + 1.5) * (22 + random() * 7));
    for (const source of VISIT_SOURCES) {
      const visitors = Math.round(people * share[source] * (0.85 + random() * 0.3));
      const home = Math.round(visitors * (source === 'facebook' ? 0.2 : 0.55));
      visits.push({ shopId, day: new Date(day), productId: '', source, views: Math.round(home * 1.7), visitors: home, starts: 0 });
      const total = selling.reduce((n, p) => n + p.weight, 0);
      for (const p of selling) {
        const first = Math.round(((visitors - home) * p.weight) / total);
        const views = Math.round(first * 1.4 + (home * p.weight) / total);
        if (views) visits.push({ shopId, day: new Date(day), productId: p.id, source, views, visitors: first, starts: Math.round((views * (0.06 + random() * 0.03))) });
      }
    }
  }
  await prisma.visits.createMany({ data: visits });
  say('Two months of visits');

  console.log(`
The demo shop is ready.
  Console   ${config().CONSOLE_URL}   sign in with ${OWNER.phone}, the code is printed where pnpm start (or pnpm dev) runs
  Shop      http://${subdomain}.${config().STOREFRONT_ROOT_DOMAIN}
What to show: docs/DEMO.md
`);
}

main().then(
  () => process.exit(0),
  (e) => {
    console.error(`\nThe demo shop could not be built. ${e instanceof Error ? e.message : e}\n`);
    if (process.env.DEBUG) console.error(e);
    process.exit(1);
  },
);
