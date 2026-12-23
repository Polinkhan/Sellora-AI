import { BadRequestException, Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import sharp, { type OutputInfo } from 'sharp';
import { config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { MediaStorage } from './storage';

const FORMATS = new Set(['jpeg', 'png', 'webp']);
const FULL = 1600;
const THUMB = 480;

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
  ) {}

  /**
   * Checks the file really is an image, then stores two re-encoded JPEGs.
   * Re-encoding drops the metadata, which on phone photos includes the GPS location.
   * JPEG because Facebook and WhatsApp link previews all accept it.
   */
  async upload(shopId: string, file: Buffer): Promise<ImageView> {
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
      data: { shopId, key, width: full.info.width, height: full.info.height },
    });
    return imageView(media);
  }
}
