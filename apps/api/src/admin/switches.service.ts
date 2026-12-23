import { Global, HttpException, Injectable, Module } from '@nestjs/common';
import { SWITCH_KEYS, type SwitchKey } from '@sellora/shared';
import { PrismaService } from '../prisma/prisma.service';

const KEEP_MS = 5000;

/** Things the team switched off for everyone. */
@Injectable()
export class SwitchesService {
  private cache: { off: Set<string>; until: number } | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async isOff(key: SwitchKey): Promise<boolean> {
    if (!this.cache || this.cache.until < Date.now()) {
      const rows = await this.prisma.switch.findMany({ where: { off: true }, select: { key: true } });
      this.cache = { off: new Set(rows.map((r) => r.key)), until: Date.now() + KEEP_MS };
    }
    return this.cache.off.has(key);
  }

  /** Stops here when it is off. */
  async requireOn(key: SwitchKey, message = 'This is off for a short while. Try again later.') {
    if (await this.isOff(key)) throw new HttpException({ error: 'switched_off', message }, 503);
  }

  async list() {
    const rows = new Map((await this.prisma.switch.findMany()).map((r) => [r.key, r]));
    return SWITCH_KEYS.map((key) => ({ key, off: rows.get(key)?.off ?? false, note: rows.get(key)?.note ?? '', updatedAt: rows.get(key)?.updatedAt ?? null }));
  }

  async set(key: SwitchKey, off: boolean, note: string) {
    await this.prisma.switch.upsert({ where: { key }, create: { key, off, note }, update: { off, note } });
    this.cache = null;
  }
}

@Global()
@Module({ providers: [SwitchesService], exports: [SwitchesService] })
export class SwitchesModule {}
