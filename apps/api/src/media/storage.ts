import { Injectable } from '@nestjs/common';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { config } from '../config';

/** Where image files live. Local disk for now; staging and production add an R2 version. */
export abstract class MediaStorage {
  abstract put(path: string, data: Buffer): Promise<void>;
}

export const mediaDir = () => resolve(config().MEDIA_DIR);

@Injectable()
export class LocalMediaStorage extends MediaStorage {
  async put(path: string, data: Buffer): Promise<void> {
    const file = resolve(mediaDir(), path);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, data);
  }
}
