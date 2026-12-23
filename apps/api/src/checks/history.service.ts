import { Injectable } from '@nestjs/common';
import type { Order, OrderStatus, Prisma } from '@sellora/db';
import { hmac } from '../common/crypto';
import { config } from '../config';

const SHOP_CAP = 2;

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

  /**
   * Records how an order ended. Call it after the order has its new status. A parcel sent back
   * after delivery moves from one count to the other. One shop counts at most SHOP_CAP times in
   * each direction for a phone, so a dishonest shop can't ruin a buyer's record on its own.
   */
  async record(tx: Prisma.TransactionClient, order: Pick<Order, 'shopId' | 'phone' | 'status'>, to: OrderStatus): Promise<void> {
    if (to !== 'delivered' && to !== 'returned') return;
    const { shopId, phone, status: from } = order;
    const here = (status: OrderStatus) => tx.order.count({ where: { shopId, phone, status } });
    const phoneHash = this.key(phone);
    // Still at the cap without this one, so it never counted.
    if (from === 'delivered' && (await here('delivered')) < SHOP_CAP) {
      await tx.deliveryHistory.updateMany({
        where: { phoneHash, delivered: { gt: 0 } },
        data: { delivered: { decrement: 1 } },
      });
    }
    if ((await here(to)) > SHOP_CAP) return;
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
