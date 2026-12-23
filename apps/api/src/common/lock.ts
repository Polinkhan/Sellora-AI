import { Prisma } from '@sellora/db';

/**
 * Makes order and stock changes in one shop take turns until the transaction ends.
 * Keeps order numbers gap-free, stops overselling, and rules out deadlocks between orders.
 */
export async function lockShop(tx: Prisma.TransactionClient, shopId: string): Promise<void> {
  await tx.$queryRaw(Prisma.sql`SELECT id FROM shops WHERE id = ${shopId} FOR UPDATE`);
}
