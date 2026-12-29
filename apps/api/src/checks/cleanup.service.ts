import { Injectable } from '@nestjs/common';
import { INCOMPLETE_KEEP_DAYS, CODE_KEEP_DAYS } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { PrismaService } from '../prisma/prisma.service';

const HOUR = 60 * 60_000;
const daysAgo = (days: number) => new Date(Date.now() - days * 24 * HOUR);

/** Deletes buyers' phone numbers once they are no longer needed, in every shop, including quiet ones. */
@Injectable()
export class CleanupService {
  constructor(
    private readonly prisma: PrismaService,
    jobs: JobsService,
  ) {
    jobs.every('cleanup', HOUR, () => this.run());
  }

  async run(): Promise<void> {
    await this.prisma.incompleteOrder.deleteMany({ where: { updatedAt: { lt: daysAgo(INCOMPLETE_KEEP_DAYS) } } });
    await this.prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await this.prisma.adminSession.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    await this.prisma.comment.deleteMany({ where: { createdAt: { lt: daysAgo(90) } } });
    // Reports look back 180 days at most.
    await this.prisma.visits.deleteMany({ where: { day: { lt: daysAgo(400) } } });
    // The limits on codes look back one day, so codes must outlive that.
    await this.prisma.otpCode.deleteMany({ where: { createdAt: { lt: daysAgo(CODE_KEEP_DAYS) } } });
  }
}
