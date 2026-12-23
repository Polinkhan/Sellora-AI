import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sharp, { type OutputInfo } from 'sharp';
import { config } from '../config';
import { photoProblem } from '../ai/images';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';
import { MediaStorage } from './storage';

const FORMATS = new Set(['jpeg', 'png', 'webp']);
const FULL = 1600;
const THUMB = 480;

export type MediaKind = 'upload' | 'cutout' | 'scene' | 'post';
export type ImageView = { id: string; url: string; thumbUrl: string; width: number; height: number };

export function imageView(m: { id: string; key: string; width: number; height: number }): ImageView {
  const base = `${config().MEDIA_PUBLIC_URL}/${m.key}`;
  return { id: m.id, url: `${base}.jpg`, thumbUrl: `${base}_s.jpg`, width: m.width, height: m.height };
}

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: MediaStorage,
    jobs: JobsService,
  ) {
    jobs.every('media.cleanup', 24 * 60 * 60_000, () => this.removeUnused());
  }

  /**
   * Checks the file really is an image, then stores two re-encoded JPEGs.
   * Re-encoding drops the metadata, which on phone photos includes the GPS location.
   * JPEG because Facebook and WhatsApp link previews all accept it.
   */
  async upload(shopId: string, file: Buffer): Promise<ImageView & { warning: string | null }> {
    const image = await this.save(shopId, file, 'upload');
    return { ...image, warning: await photoProblem(file).catch(() => null) };
  }

  /** Stores a picture. `kind` says where it came from. */
  async save(shopId: string, file: Buffer, kind: MediaKind): Promise<ImageView> {
    let full: { data: Buffer; info: OutputInfo };
    let thumb: Buffer;
    try {
      const image = sharp(file, { limitInputPixels: 120_000_000 });
      const { format } = await image.metadata();
      if (!format || !FORMATS.has(format)) throw new Error(`unsupported format ${format}`);
      const upright = image.rotate().flatten({ background: '#ffffff' });
      full = await upright
        .clone()
        .resize(FULL, FULL, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer({ resolveWithObject: true });
      thumb = await upright
        .clone()
        .resize(THUMB, THUMB, { fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 78, mozjpeg: true })
        .toBuffer();
    } catch {
      throw new BadRequestException({
        error: 'invalid_image',
        message: "We couldn't read this photo. Use a JPG, PNG or WebP file.",
      });
    }

    const key = `${shopId}/${randomBytes(12).toString('hex')}`;
    await this.storage.put(`${key}.jpg`, full.data);
    await this.storage.put(`${key}_s.jpg`, thumb);
    const media = await this.prisma.media.create({
      data: { shopId, kind, key, width: full.info.width, height: full.info.height },
    });
    return imageView(media);
  }

  /** The full-size file of one of the shop's photos. */
  async bytes(shopId: string, id: string): Promise<Buffer> {
    const media = await this.prisma.media.findFirst({ where: { id, shopId } });
    if (!media) throw new BadRequestException({ error: 'unknown_image', message: 'A photo is missing. Upload it again.' });
    return this.storage.read(`${media.key}.jpg`);
  }

  /**
   * Deletes photos nothing uses any more: not a product, a post, a draft or any kept version of a page.
   * New ones get a week, because a form may still be open.
   */
  async removeUnused(): Promise<number> {
    const unused = await this.prisma.$queryRaw<{ id: string; key: string }[]>`
      SELECT m.id, m.key FROM media m
      WHERE m."createdAt" < now() AT TIME ZONE 'utc' - interval '7 days'
        AND m."productId" IS NULL
        AND NOT EXISTS (SELECT 1 FROM posts o WHERE o."shopId" = m."shopId" AND m.id = ANY(o."imageIds"))
        AND NOT EXISTS (SELECT 1 FROM pages p WHERE p."shopId" = m."shopId" AND p.draft::text LIKE '%"' || m.id || '"%')
        AND NOT EXISTS (SELECT 1 FROM page_versions v WHERE v."shopId" = m."shopId" AND v.spec::text LIKE '%"' || m.id || '"%')
      LIMIT 500`;
    for (const { id, key } of unused) {
      // The row first: a file without a row wastes a little space, a row without a file shows a broken photo.
      await this.prisma.media.delete({ where: { id } });
      await this.removeFiles(key);
    }
    return unused.length;
  }

  /** Before a shop is deleted. */
  async removeAll(shopId: string) {
    for (const { key } of await this.prisma.media.findMany({ where: { shopId }, select: { key: true } })) await this.removeFiles(key);
  }

  private async removeFiles(key: string) {
    await this.storage.remove(`${key}.jpg`);
    await this.storage.remove(`${key}_s.jpg`);
  }
}
