import { Injectable } from '@nestjs/common';
import type { OrderStatus, Prisma } from '@sellora/db';
import { hmac } from '../common/crypto';
import { config } from '../config';

/**
 * How often a phone number accepts deliveries, across all shops. Only a keyed hash of the
 * number and two counts are kept, so no shop can learn where else someone orders.
 */
@Injectable()
export class HistoryService {
  private key(phone: string): string {
    return hmac(config().PHONE_HASH_SECRET, phone);
  }

  async find(tx: Prisma.TransactionClient, phone: string): Promise<{ delivered: number; returned: number }> {
    const row = await tx.deliveryHistory.findUnique({ where: { phoneHash: this.key(phone) } });
    return { delivered: row?.delivered ?? 0, returned: row?.returned ?? 0 };
  }

  /** Records how an order ended. A parcel sent back after delivery moves from one count to the other. */
  async record(tx: Prisma.TransactionClient, phone: string, from: OrderStatus, to: OrderStatus): Promise<void> {
    if (to !== 'delivered' && to !== 'returned') return;
    const phoneHash = this.key(phone);
    if (from === 'delivered') {
      await tx.deliveryHistory.updateMany({
        where: { phoneHash, delivered: { gt: 0 } },
        data: { delivered: { decrement: 1 } },
      });
    }
    const delivered = to === 'delivered' ? 1 : 0;
    const returned = 1 - delivered;
    // One statement, because orders in different shops can finish at the same moment.
    await tx.$executeRaw`
      INSERT INTO delivery_history ("phoneHash", delivered, returned, "updatedAt")
      VALUES (${phoneHash}, ${delivered}, ${returned}, now() AT TIME ZONE 'utc')
      ON CONFLICT ("phoneHash") DO UPDATE SET
        delivered = delivery_history.delivered + EXCLUDED.delivered,
        returned = delivery_history.returned + EXCLUDED.returned,
        "updatedAt" = EXCLUDED."updatedAt"`;
  }
}
