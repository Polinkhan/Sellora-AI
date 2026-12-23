import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { INCOMPLETE_KEEP_DAYS, SMS_CODE_KEEP_DAYS } from '../config';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 60 * 60_000;
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * HOUR);

/**
 * Deletes buyers' phone numbers once they are no longer needed, in every shop, including
 * quiet ones. Several API servers doing this at once is harmless.
 */
@Injectable()
export class CleanupService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Cleanup');
  private timer?: NodeJS.Timeout;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    const run = () => this.run().catch((e) => this.logger.error(`Cleanup failed: ${e}`));
    void run();
    this.timer = setInterval(run, HOUR);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async run(): Promise<void> {
    await this.prisma.incompleteOrder.deleteMany({ where: { updatedAt: { lt: daysAgo(INCOMPLETE_KEEP_DAYS) } } });
    // The SMS limits look back one day, so codes must outlive that.
    await this.prisma.otpCode.deleteMany({ where: { createdAt: { lt: daysAgo(SMS_CODE_KEEP_DAYS) } } });
  }
}
