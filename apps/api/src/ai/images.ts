import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import { config } from '../config';
import { OutsideError } from '../common/outside';
import { AiError } from './model';

/** Cuts products out of photos and puts them somewhere new. Never asked to draw text. */
export abstract class ImageProvider {
  abstract readonly name: string;
  /** Millionths of a US dollar per picture. */
  abstract readonly cost: { cutout: number; scene: number };
  /** A PNG of the product alone. */
  abstract cutout(photo: Buffer): Promise<Buffer>;
  abstract scene(photo: Buffer, prompt: string): Promise<Buffer>;
}

/**
 * Runs on our own server and costs nothing. It can only cut a product out of a plain background,
 * and its scenes are soft studio backdrops.
 */
@Injectable()
export class LocalImages extends ImageProvider {
  readonly name = 'local';
  readonly cost = { cutout: 0, scene: 0 };

  async cutout(photo: Buffer): Promise<Buffer> {
    const { data, info } = await sharp(photo).resize(1200, 1200, { fit: 'inside', withoutEnlargement: true }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const { width: w, height: h } = info;
    const edge: number[] = [];
    for (let x = 0; x < w; x += 4) edge.push(x, (h - 1) * w + x);
    for (let y = 0; y < h; y += 4) edge.push(y * w, y * w + w - 1);
    const median = [0, 1, 2].map((c) => edge.map((i) => data[i * 3 + c]!).sort((a, b) => a - b)[edge.length >> 1]!);
    const far = (i: number) => Math.max(...median.map((m, c) => Math.abs(data[i * 3 + c]! - m)));
    if (edge.filter((i) => far(i) > 40).length > edge.length * 0.15) {
      throw new AiError('This photo has a busy background. Take it again in front of a plain wall or sheet. Your credits are back.');
    }
    // Everything the background's colour reaches from the edges is background.
    const outside = new Uint8Array(w * h);
    const queue = edge.filter((i) => far(i) <= 40);
    for (const i of queue) outside[i] = 1;
    while (queue.length) {
      const i = queue.pop()!;
      const x = i % w;
      for (const n of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (n >= 0 && n < w * h && !outside[n] && far(n) <= 28) {
          outside[n] = 1;
          queue.push(n);
        }
      }
    }
    const mask = Buffer.from(outside.map((v) => (v ? 0 : 255)));
    const soft = await sharp(mask, { raw: { width: w, height: h, channels: 1 } }).blur(1.1).extractChannel(0).raw().toBuffer();
    const cut = await sharp(data, { raw: { width: w, height: h, channels: 3 } }).joinChannel(soft, { raw: { width: w, height: h, channels: 1 } }).png().toBuffer();
    return sharp(cut).trim({ threshold: 1 }).png().toBuffer().catch(() => {
      throw new AiError("We couldn't find the product in this photo. Your credits are back.");
    });
  }

  async scene(photo: Buffer, prompt: string): Promise<Buffer> {
    const cut = await sharp(await this.cutout(photo)).resize(820, 820, { fit: 'inside' }).png().toBuffer({ resolveWithObject: true });
    const [top, floor] = /festive/.test(prompt) ? ['#f6dfb8', '#e9bf82'] : /outdoor/.test(prompt) ? ['#e3ecdf', '#c9d8c4'] : /home/.test(prompt) ? ['#f1e9df', '#dfd0bd'] : ['#f2f3f4', '#dcdfe3'];
    const { width, height } = cut.info;
    const base = 1080;
    const left = Math.round((1200 - width) / 2);
    const backdrop = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200">
      <defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.72" stop-color="${top}"/><stop offset="0.8" stop-color="${floor}"/><stop offset="1" stop-color="${floor}"/></linearGradient>
      <radialGradient id="s"><stop offset="0" stop-color="#000" stop-opacity="0.32"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>
      <rect width="1200" height="1200" fill="url(#w)"/><ellipse cx="600" cy="${base}" rx="${width * 0.56}" ry="42" fill="url(#s)"/></svg>`;
    return sharp(Buffer.from(backdrop)).composite([{ input: cut.data, left, top: base - height }]).jpeg({ quality: 90 }).toBuffer();
  }
}

/** Photoroom: cut-outs from any background, and generated scenes. https://docs.photoroom.com */
@Injectable()
export class PhotoroomImages extends ImageProvider {
  readonly name = 'photoroom';
  readonly cost = { cutout: 20_000, scene: 100_000 };

  cutout(photo: Buffer) {
    return this.send('https://sdk.photoroom.com/v1/segment', 'image_file', photo, { format: 'png' });
  }

  scene(photo: Buffer, prompt: string) {
    return this.send('https://image-api.photoroom.com/v2/edit', 'imageFile', photo, {
      'background.prompt': prompt,
      outputSize: '1200x1200',
      padding: '0.12',
      'shadow.mode': 'ai.soft',
    });
  }

  private async send(url: string, field: string, photo: Buffer, values: Record<string, string>): Promise<Buffer> {
    const form = new FormData();
    form.append(field, new Blob([new Uint8Array(photo)], { type: 'image/jpeg' }), 'photo.jpg');
    for (const [key, value] of Object.entries(values)) form.append(key, value);
    let res: Response;
    try {
      res = await fetch(url, { method: 'POST', headers: { 'x-api-key': config().PHOTOROOM_API_KEY }, body: form, signal: AbortSignal.timeout(60_000), redirect: 'error' });
    } catch {
      throw new AiError('The picture service is busy. Your credits are back. Try again in a few minutes.', true);
    }
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const retry = res.status === 429 || res.status >= 500;
    if (!retry && res.status !== 400) throw new OutsideError('auth', `Photoroom answered ${res.status}`);
    throw new AiError(retry ? 'The picture service is busy. Your credits are back. Try again in a few minutes.' : "We couldn't work with this photo. Your credits are back.", retry);
  }
}

/** What is wrong with a photo, before a seller spends credits on it. */
export async function photoProblem(photo: Buffer): Promise<string | null> {
  const image = sharp(photo);
  const [{ width = 0, height = 0 }, stats] = await Promise.all([image.metadata(), sharp(photo).resize(600, 600, { fit: 'inside', withoutEnlargement: true }).stats()]);
  if (Math.min(width, height) < 500) return 'This photo is small. A larger one will look sharper in your shop.';
  const light = stats.channels.slice(0, 3).reduce((n, c) => n + c.mean, 0) / Math.min(3, stats.channels.length);
  if (light < 45) return 'This photo is dark. Try again near a window.';
  if (stats.sharpness < 0.6) return 'This photo looks blurred. Hold the phone still and try again.';
  return null;
}
