import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type User } from '@sellora/db';
import {
  pageImageIds,
  pageSpecSchema,
  publishProblem,
  standardPage,
  type PageKind,
  type PageSpec,
} from '@sellora/shared';
import { OPEN } from '../common/open';
import { imageView, type ImageView } from '../media/media.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import { ShopsService } from '../shops/shops.service';

export const HOME = 'home';
const HISTORY = 20;

@Injectable()
export class PagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
    private readonly shops: ShopsService,
  ) {}

  /** The home page and one entry per product, with where each stands. */
  async list(shopId: string) {
    const [pages, products] = await Promise.all([
      this.prisma.page.findMany({ where: { shopId }, include: { publishedVersion: { select: { createdAt: true } } } }),
      this.products.list(shopId),
    ]);
    const state = (key: string) => {
      const page = pages.find((p) => p.key === key);
      return { hasDraft: page?.draft != null, publishedAt: page?.publishedVersion?.createdAt ?? null };
    };
    return {
      home: { key: HOME, ...state(HOME) },
      products: products.map((p) => ({
        key: p.id,
        name: p.name,
        status: p.status,
        thumbUrl: p.images[0]?.thumbUrl ?? null,
        ...state(p.id),
      })),
    };
  }

  /** Everything the editor needs: the page and the data its preview shows. */
  async forEditor(shopId: string, key: string) {
    const target = await this.target(shopId, key);
    const [page, shop, live, job] = await Promise.all([
      this.prisma.page.findUnique({
        where: { shopId_key: { shopId, key } },
        include: { publishedVersion: true },
      }),
      this.shops.publicById(shopId),
      this.products.publicList(target.subdomain),
      // A page the AI is writing, or finished while the seller was away.
      this.prisma.aiJob.findFirst({
        where: { shopId, type: 'page', target: key, usedAt: null, status: { not: 'failed' }, createdAt: { gt: new Date(Date.now() - 7 * 24 * 60 * 60_000) } },
        orderBy: { createdAt: 'desc' },
        select: { id: true },
      }),
    ]);
    const published = readSpec(page?.publishedVersion?.spec);
    const spec = readSpec(page?.draft) ?? published ?? standardPage(target.kind, shop.language);
    return {
      kind: target.kind,
      spec,
      hasDraft: page?.draft != null,
      publishedAt: page?.publishedVersion?.createdAt ?? null,
      images: await this.images(shopId, [spec]),
      aiJobId: job?.id ?? null,
      preview: {
        shop,
        products: live.products,
        total: live.total,
        product: target.kind === 'product' ? await this.products.buyerPreview(shopId, key) : null,
      },
    };
  }

  async saveDraft(shopId: string, key: string, spec: PageSpec) {
    const { productId } = await this.target(shopId, key);
    await this.checkImages(shopId, spec);
    await this.prisma.page.upsert({
      where: { shopId_key: { shopId, key } },
      create: { shopId, key, productId, draft: spec },
      update: { draft: spec },
    });
    return { saved: true };
  }

  async publish(shopId: string, user: User, key: string, spec: PageSpec) {
    const { kind, productId } = await this.target(shopId, key);
    const problem = publishProblem(kind, spec);
    if (problem) throw new BadRequestException({ error: 'not_ready', message: problem });
    await this.checkImages(shopId, spec);
    const publishedAt = await this.prisma.$transaction(async (tx) => {
      const page = await tx.page.upsert({
        where: { shopId_key: { shopId, key } },
        create: { shopId, key, productId },
        update: {},
      });
      const version = await tx.pageVersion.create({ data: { shopId, pageId: page.id, spec, createdById: user.id } });
      await tx.page.update({
        where: { id: page.id },
        data: { publishedVersionId: version.id, draft: Prisma.DbNull },
      });
      await tx.auditLog.create({
        data: { shopId, actorId: user.id, action: 'page.published', entity: 'page', entityId: page.id },
      });
      return version.createdAt;
    });
    return { publishedAt };
  }

  /** Back to the standard page. Earlier versions stay in the history. */
  async unpublish(shopId: string, user: User, key: string) {
    await this.target(shopId, key);
    await this.prisma.$transaction([
      this.prisma.page.updateMany({
        where: { shopId, key },
        data: { publishedVersionId: null, draft: Prisma.DbNull },
      }),
      this.prisma.auditLog.create({
        data: { shopId, actorId: user.id, action: 'page.unpublished', entity: 'page', entityId: key },
      }),
    ]);
    return this.forEditor(shopId, key);
  }

  async versions(shopId: string, key: string) {
    await this.target(shopId, key);
    const versions = await this.prisma.pageVersion.findMany({
      where: { shopId, page: { key, shopId } },
      orderBy: { createdAt: 'desc' },
      take: HISTORY,
      include: { publishedOn: { select: { id: true } } },
    });
    return versions.map((v) => ({ id: v.id, createdAt: v.createdAt, live: v.publishedOn !== null }));
  }

  async version(shopId: string, key: string, id: string) {
    const found = await this.prisma.pageVersion.findFirst({ where: { id, shopId, page: { key, shopId } } });
    const spec = readSpec(found?.spec);
    if (!spec) throw new NotFoundException({ error: 'version_not_found', message: 'This version is no longer available.' });
    return { spec, images: await this.images(shopId, [spec]) };
  }

  /** The published page for buyers. A null spec means the standard page. */
  async publicPage(subdomain: string, slug?: string) {
    const page = await this.prisma.page.findFirst({
      where: {
        shop: { subdomain: subdomain.toLowerCase(), ...OPEN },
        ...(slug === undefined ? { key: HOME } : { product: { slug, status: 'active' } }),
      },
      include: { publishedVersion: true },
    });
    const spec = readSpec(page?.publishedVersion?.spec);
    return { spec, images: page && spec ? await this.images(page.shopId, [spec]) : {} };
  }

  /** Checks that the key names a page this shop can have. */
  private async target(shopId: string, key: string) {
    const { subdomain } = await this.prisma.shop.findUniqueOrThrow({ where: { id: shopId }, select: { subdomain: true } });
    if (key === HOME) return { kind: 'home' as PageKind, productId: null, subdomain };
    const product = await this.prisma.product.findFirst({ where: { id: key, shopId }, select: { id: true } });
    if (!product) throw new NotFoundException({ error: 'page_not_found', message: 'Page not found.' });
    return { kind: 'product' as PageKind, productId: product.id, subdomain };
  }

  private async checkImages(shopId: string, spec: PageSpec) {
    const ids = pageImageIds(spec);
    if (ids.length && (await this.prisma.media.count({ where: { shopId, id: { in: ids } } })) !== ids.length) {
      throw new BadRequestException({ error: 'unknown_image', message: 'A photo is missing. Upload it again.' });
    }
  }

  async images(shopId: string, specs: PageSpec[]): Promise<Record<string, ImageView>> {
    const ids = specs.flatMap(pageImageIds);
    if (!ids.length) return {};
    const media = await this.prisma.media.findMany({ where: { shopId, id: { in: ids } } });
    return Object.fromEntries(media.map((m) => [m.id, imageView(m)]));
  }
}

/** A stored page that no longer fits the format counts as missing, so buyers get the standard page. */
export function readSpec(value: unknown): PageSpec | null {
  if (value == null) return null;
  const parsed = pageSpecSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

