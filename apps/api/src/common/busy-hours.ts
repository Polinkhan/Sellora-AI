import { Prisma } from '@sellora/db';

/** Orders from the shop by hour of the day in Dhaka, 0 to 23. Orders typed in by staff don't count. */
export async function busyHours(db: Pick<Prisma.TransactionClient, '$queryRaw'>, shopId: string, since: Date): Promise<number[]> {
  const rows = await db.$queryRaw<{ hour: number; n: number }[]>`
    SELECT extract(hour FROM "createdAt" + interval '6 hours')::int AS hour, count(*)::int AS n
    FROM orders WHERE "shopId" = ${shopId} AND source <> 'manual' AND status <> 'cancelled' AND "createdAt" >= ${since} GROUP BY 1`;
  return Array.from({ length: 24 }, (_, hour) => rows.find((r) => r.hour === hour)?.n ?? 0);
}
