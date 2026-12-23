import { Injectable } from '@nestjs/common';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { config } from '../config';

/** Where image files live. Local disk for now; staging and production add an R2 version. */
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
