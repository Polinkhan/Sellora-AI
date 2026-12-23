import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { AwsClient } from 'aws4fetch';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { config } from '../config';

/** Where image files live: a folder on one machine, or a bucket every machine shares. */
export abstract class MediaStorage {
  abstract put(path: string, data: Buffer): Promise<void>;
  abstract read(path: string): Promise<Buffer>;
  /** Fine when the file is already gone. */
  abstract remove(path: string): Promise<void>;
}

export const mediaDir = () => resolve(config().MEDIA_DIR);

@Injectable()
export class LocalMediaStorage extends MediaStorage {
  async put(path: string, data: Buffer): Promise<void> {
    const file = resolve(mediaDir(), path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, data);
  }

  read(path: string): Promise<Buffer> {
    return readFile(resolve(mediaDir(), path));
  }

  async remove(path: string): Promise<void> {
    await rm(resolve(mediaDir(), path), { force: true });
  }
}

/**
 * Cloudflare R2, or any storage that speaks S3. Buyers get the files from the bucket's own public address
 * (MEDIA_PUBLIC_URL), so the API only writes, reads and deletes.
 */
@Injectable()
export class S3MediaStorage extends MediaStorage {
  private readonly logger = new Logger('Media');
  private readonly bucket: string;
  private readonly client: AwsClient;

  constructor() {
    super();
    const { S3_ENDPOINT, S3_BUCKET, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = config();
    this.bucket = `${S3_ENDPOINT.replace(/\/+$/, '')}/${S3_BUCKET}`;
    this.client = new AwsClient({ accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY, region: S3_REGION, service: 's3', retries: 2, initRetryMs: 200 });
  }

  async put(path: string, data: Buffer): Promise<void> {
    // Names are random and never reused, so browsers may keep the file forever.
    await this.call('PUT', path, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' }, data);
  }

  async read(path: string): Promise<Buffer> {
    return Buffer.from(await (await this.call('GET', path)).arrayBuffer());
  }

  async remove(path: string): Promise<void> {
    await this.call('DELETE', path);
  }

  private async call(method: 'PUT' | 'GET' | 'DELETE', path: string, headers?: Record<string, string>, data?: Buffer): Promise<Response> {
    let why: string;
    try {
      const res = await this.client.fetch(`${this.bucket}/${path}`, { method, headers, body: data && new Uint8Array(data), signal: AbortSignal.timeout(30_000) });
      if (res.ok || (method === 'DELETE' && res.status === 404)) return res;
      why = `${res.status} ${(await res.text()).slice(0, 300)}`;
    } catch (e) {
      why = String(e);
    }
    this.logger.error(`${method} ${path}: ${why}`);
    throw new ServiceUnavailableException({ error: 'storage', message: "Photos can't be saved or opened right now. Try again in a minute." });
  }
}
