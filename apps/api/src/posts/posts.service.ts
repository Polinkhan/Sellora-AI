import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { Media, Post, Prisma, User } from '@sellora/db';
import {
  MAX_POST_IMAGES,
  addDays,
  bestHour,
  dhakaTime,
  formatTaka,
  policyProblems,
  postHour,
  wrongPrices,
  type Caption,
  type Language,
  type PostImageInput,
  type UpdatePostInput,
} from '@sellora/shared';
import { randomBytes } from 'node:crypto';
import { drawPostImage } from '../ai/post-image';
import { busyHours } from '../common/busy-hours';
import { shopUrl } from '../config';
import { MediaService, imageView } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { ShopsService } from '../shops/shops.service';

type Tx = Prisma.TransactionClient;
type Designs = Record<string, PostImageInput>;
export type Drawn = { imageId: string; design: PostImageInput };

const include = {
  product: { select: { id: true, name: true, slug: true, price: true, comparePrice: true, images: { orderBy: { position: 'asc' } } } },
  channel: { select: { id: true, name: true } },
  shop: { select: { subdomain: true, host: true, deliveryInside: true, deliveryOutside: true, freeDeliveryMin: true } },
} satisfies Prisma.PostInclude;
type FullPost = Prisma.PostGetPayload<{ include: typeof include }>;

/** Facebook posts: made here by hand or by the AI, then shared by the seller or published to their Page. */
@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly shops: ShopsService,
  ) {}

  async list(shopId: string) {
    const posts = await this.prisma.post.findMany({ where: { shopId }, include, orderBy: { createdAt: 'desc' }, take: 100 });
    return this.views(shopId, posts);
  }

  /** One month, by the day in Dhaka. */
  async calendar(shopId: string, month: string) {
    const from = dhakaTime(`${month}-01`, 0);
    const to = dhakaTime(`${addDays(`${month}-01`, 31).slice(0, 7)}-01`, 0);
    const range = { gte: from, lt: to };
    const [posts, hours] = await Promise.all([
      this.prisma.post.findMany({
        where: {
          shopId,
          OR: [{ status: 'published', publishedAt: range }, { status: { in: ['scheduled', 'publishing'] }, scheduledAt: range }, { status: { in: ['draft', 'failed'] }, plannedAt: range }],
        },
        include,
        take: 300,
      }),
      busyHours(this.prisma, shopId, new Date(Date.now() - 90 * 24 * 60 * 60_000)),
    ]);
    const best = bestHour(hours);
    return { month, best: { ...best, hour: postHour(best.hour) }, posts: await this.views(shopId, posts) };
  }

  async get(shopId: string, id: string) {
    return (await this.views(shopId, [await this.find(shopId, id)]))[0]!;
  }

  /** A plain post without AI: the product's photos, its price and its link. */
  async create(shopId: string, user: User, productId: string) {
    const { product, shop } = await this.about(shopId, productId);
    const code = newCode();
    const bn = shop.defaultLanguage === 'bn';
    const caption = [
      product.name,
      `${bn ? 'দাম' : 'Price'}: ${formatTaka(product.price, shop.defaultLanguage)}`,
      bn ? 'সারা দেশে ক্যাশ অন ডেলিভারি।' : 'Cash on delivery all over Bangladesh.',
      `${bn ? 'অর্ডার করুন' : 'Order here'}: ${link(shop, product.slug, code)}`,
    ].join('\n\n');
    const post = await this.prisma.post.create({
      data: { shopId, productId, code, caption, imageIds: product.images.slice(0, MAX_POST_IMAGES).map((i) => i.id), createdById: user.id },
    });
    return this.get(shopId, post.id);
  }

  async createFromAi(tx: Tx, shopId: string, userId: string | null, productId: string, captions: Caption[], drawn: Drawn[], plan: { plannedAt?: Date; idea?: string } = {}): Promise<string> {
    const product = await tx.product.findFirstOrThrow({ where: { id: productId, shopId }, include: { shop: { select: { subdomain: true, host: true } } } });
    const code = newCode();
    const url = link(product.shop, product.slug, code);
    const ready = captions.map((c) => ({ ...c, text: c.text.includes('{link}') ? c.text.replaceAll('{link}', url) : `${c.text.trim()}\n\n${url}` }));
    const post = await tx.post.create({
      data: {
        shopId,
        productId,
        code,
        captions: ready,
        caption: ready[0]!.text,
        imageIds: drawn.map((d) => d.imageId),
        designs: Object.fromEntries(drawn.map((d) => [d.imageId, d.design])),
        createdById: userId,
        ...plan,
      },
    });
    return post.id;
  }

  async update(shopId: string, id: string, input: UpdatePostInput) {
    const post = await this.editable(shopId, id);
    if (input.imageIds) await this.checkImages(shopId, input.imageIds);
    await this.prisma.post.update({ where: { id: post.id }, data: input });
    return this.get(shopId, id);
  }

  async remove(shopId: string, id: string) {
    await this.editable(shopId, id);
    await this.prisma.post.deleteMany({ where: { id, shopId } });
    return { removed: true };
  }

  /** Draws a picture for the post, new or in place of another one. Costs no credits: only our own code runs. */
  async drawInto(shopId: string, id: string, input: PostImageInput, replaces?: string) {
    const post = await this.editable(shopId, id);
    if (!post.productId) throw new BadRequestException({ error: 'no_product', message: 'The product of this post was removed.' });
    if (replaces ? !post.imageIds.includes(replaces) : post.imageIds.length >= MAX_POST_IMAGES) {
      throw new BadRequestException({ error: 'too_many_images', message: replaces ? 'This picture was removed.' : `A post can have up to ${MAX_POST_IMAGES} photos.` });
    }
    const captions = post.captions as Caption[];
    const { defaultLanguage } = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId }, select: { defaultLanguage: true } });
    const drawn = await this.draw(shopId, post.productId, input, captions[0]?.language ?? defaultLanguage);
    const designs = { ...(post.designs as Designs), [drawn.imageId]: drawn.design };
    if (replaces) delete designs[replaces];
    await this.prisma.post.update({
      where: { id: post.id },
      data: { imageIds: replaces ? post.imageIds.map((x) => (x === replaces ? drawn.imageId : x)) : [...post.imageIds, drawn.imageId], designs },
    });
    return this.get(shopId, id);
  }

  async draw(shopId: string, productId: string, design: PostImageInput, language: Language): Promise<Drawn> {
    const { product, shop } = await this.about(shopId, productId);
    const { theme } = await this.shops.publicById(shopId);
    const photoId = design.photoId ?? product.images[0]?.id ?? null;
    const file = await drawPostImage({
      design: design.design,
      headline: design.headline,
      points: design.points,
      photo: photoId ? await this.media.bytes(shopId, photoId) : null,
      shopName: shop.name,
      palette: theme.palette,
      language,
      price: product.price,
      comparePrice: product.comparePrice,
    });
    const image = await this.media.save(shopId, file, 'post');
    return { imageId: image.id, design: { ...design, photoId } };
  }

  private async about(shopId: string, productId: string) {
    const product = await this.prisma.product.findFirst({ where: { id: productId, shopId }, include: { shop: true, images: { orderBy: { position: 'asc' } } } });
    if (!product) throw new NotFoundException({ error: 'product_not_found', message: 'Product not found.' });
    return { product, shop: product.shop };
  }

  async find(shopId: string, id: string): Promise<FullPost> {
    const post = await this.prisma.post.findFirst({ where: { id, shopId }, include });
    if (!post) throw new NotFoundException({ error: 'post_not_found', message: 'Post not found.' });
    return post;
  }

  private async editable(shopId: string, id: string) {
    const post = await this.find(shopId, id);
    if (post.status === 'publishing' || post.status === 'published') {
      throw new BadRequestException({ error: 'post_published', message: 'This post is on Facebook already. Change it there.' });
    }
    return post;
  }

  private async checkImages(shopId: string, ids: string[]) {
    if ((await this.prisma.media.count({ where: { shopId, id: { in: ids } } })) !== new Set(ids).size) {
      throw new BadRequestException({ error: 'unknown_image', message: 'A photo is missing. Upload it again.' });
    }
  }

  private async views(shopId: string, posts: FullPost[]) {
    const media = await this.prisma.media.findMany({ where: { shopId, id: { in: posts.flatMap((p) => p.imageIds) } } });
    const byId = new Map(media.map((m) => [m.id, m]));
    const sold = await this.prisma.order.groupBy({ by: ['postId'], where: { shopId, postId: { in: posts.map((p) => p.id) }, status: { not: 'cancelled' } }, _count: true, _sum: { total: true } });
    return posts.map((p) => {
      const result = sold.find((s) => s.postId === p.id);
      return { ...postView(p, byId), orders: result?._count ?? 0, sales: result?._sum.total ?? 0 };
    });
  }
}

function postView(p: FullPost, media: Map<string, Media>) {
  const designs = p.designs as Designs;
  return {
    id: p.id,
    status: p.status,
    caption: p.caption,
    captions: p.captions as Caption[],
    images: p.imageIds.flatMap((id) => {
      const m = media.get(id);
      return m ? [{ ...imageView(m), design: designs[id] ?? null }] : [];
    }),
    product: p.product && { id: p.product.id, name: p.product.name, images: p.product.images.map(imageView) },
    link: p.product ? link(p.shop, p.product.slug, p.code) : `${shopUrl(p.shop)}/?ref=${p.code}`,
    warnings: captionProblems(p),
    channel: p.channel,
    plannedAt: p.plannedAt,
    idea: p.idea,
    scheduledAt: p.scheduledAt,
    publishedAt: p.publishedAt,
    permalink: p.permalink,
    problem: p.problem,
    createdAt: p.createdAt,
  };
}

/** What Facebook may reject or a buyer may complain about, checked every time the caption changes. */
function captionProblems(p: Pick<Post, 'caption'> & Pick<FullPost, 'product' | 'shop'>) {
  const { product, shop } = p;
  const allowed = [shop.deliveryInside, shop.deliveryOutside, shop.freeDeliveryMin ?? 0];
  const wrong = product ? wrongPrices(p.caption, [...allowed, product.price, product.comparePrice ?? 0, (product.comparePrice ?? 0) - product.price]) : [];
  return [...policyProblems(p.caption), ...[...new Set(wrong)].map((quote) => ({ quote, why: 'This amount is not the price or delivery charge in your shop.' }))];
}

const link = (shop: { subdomain: string; host: string | null }, slug: string, code: string) => `${shopUrl(shop)}/p/${slug}?ref=${code}`;
const newCode = () => randomBytes(5).toString('base64url').replace(/[-_]/g, 'x').toLowerCase();
