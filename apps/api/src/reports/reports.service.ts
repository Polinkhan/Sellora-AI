import { Injectable } from '@nestjs/common';
import type { CountVisitInput, Report, VisitSource } from '@sellora/shared';
import { OPEN } from '../common/open';
import { PlansService } from '../plans/plans.service';
import { busyHours } from '../common/busy-hours';
import { PrismaService } from '../prisma/prisma.service';

const DAY = 24 * 60 * 60_000;
const DHAKA = 6 * 60 * 60_000;
/** Programs that open links: previews, search engines, monitors. */
const PROGRAMS = /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|monitor|curl|python/i;

/** The day in Dhaka, `ago` days back, as 2026-12-23. */
const dhakaDay = (ago = 0) => new Date(Date.now() + DHAKA - ago * DAY).toISOString().slice(0, 10);

/** Counts visits to shops, and turns visits and orders into the seller's report. */
@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly plans: PlansService,
  ) {}

  /** Every shop's visits are counted, so a seller who moves to Pro sees the weeks before as well. */
  async count(subdomain: string, { slug, source, ref, first, start }: CountVisitInput, agent: string): Promise<void> {
    if (PROGRAMS.test(agent)) return;
    const shop = await this.prisma.shop.findFirst({ where: { subdomain: subdomain.toLowerCase(), ...OPEN }, select: { id: true } });
    if (!shop) return;
    const product = slug ? await this.prisma.product.findFirst({ where: { shopId: shop.id, slug, status: 'active' }, select: { id: true } }) : null;
    const [views, visitors, starts] = start ? [0, 0, 1] : [1, first ? 1 : 0, 0];
    await this.prisma.$executeRaw`
      INSERT INTO visits ("shopId", day, "productId", source, views, visitors, starts)
      VALUES (${shop.id}, ${dhakaDay()}::date, ${product?.id ?? ''}, ${source}, ${views}, ${visitors}, ${starts})
      ON CONFLICT ("shopId", day, "productId", source) DO UPDATE
      SET views = visits.views + excluded.views, visitors = visits.visitors + excluded.visitors, starts = visits.starts + excluded.starts`;
    if (ref && !start) await this.prisma.post.updateMany({ where: { shopId: shop.id, code: ref }, data: { visits: { increment: 1 } } });
    if (ref && !start) await this.prisma.campaign.updateMany({ where: { shopId: shop.id, code: ref }, data: { visits: { increment: 1 } } });
  }

  async report(shopId: string, days: number): Promise<Report> {
    if (!(await this.plans.features(shopId)).marketing) return { inPlan: false };
    const [from, to, earlier] = [dhakaDay(days - 1), dhakaDay(), dhakaDay(2 * days - 1)];
    // Timestamps are kept in UTC. Dhaka is six hours ahead all year.
    const since = new Date(Date.parse(from) - DHAKA);
    const sql = this.prisma.$queryRaw.bind(this.prisma);
    const live = { shopId, createdAt: { gte: since }, status: { not: 'cancelled' as const } };

    const visitDays = await sql<{ day: string; visitors: number; starts: number }[]>`
      SELECT day::text, sum(visitors)::int AS visitors, sum(starts)::int AS starts FROM visits
      WHERE "shopId" = ${shopId} AND day >= ${earlier}::date GROUP BY day`;
    const orderDays = await sql<{ day: string; orders: number; shopOrders: number; sales: bigint }[]>`
      SELECT ("createdAt" + interval '6 hours')::date::text AS day, count(*)::int AS orders,
        (count(*) FILTER (WHERE source <> 'manual'))::int AS "shopOrders", sum(total) AS sales
      FROM orders WHERE "shopId" = ${shopId} AND status <> 'cancelled' AND "createdAt" >= ${new Date(Date.parse(earlier) - DHAKA)}
      GROUP BY 1`;
    const sources = await sql<{ source: VisitSource; visitors: number }[]>`
      SELECT source, sum(visitors)::int AS visitors FROM visits
      WHERE "shopId" = ${shopId} AND day >= ${from}::date GROUP BY source HAVING sum(visitors) > 0 ORDER BY 2 DESC`;
    const products = await sql<{ id: string; name: string; views: number; sold: number; sales: bigint }[]>`
      SELECT p.id, p.name, coalesce(v.views, 0)::int AS views, coalesce(o.sold, 0)::int AS sold, coalesce(o.sales, 0) AS sales
      FROM products p
      LEFT JOIN (SELECT "productId", sum(views) AS views FROM visits WHERE "shopId" = ${shopId} AND day >= ${from}::date GROUP BY 1) v ON v."productId" = p.id
      LEFT JOIN (
        SELECT i."productId", sum(i.quantity) AS sold, sum(i.quantity::bigint * i."unitPrice") AS sales
        FROM order_items i JOIN orders o ON o.id = i."orderId"
        WHERE o."shopId" = ${shopId} AND o.status <> 'cancelled' AND o."createdAt" >= ${since} GROUP BY 1
      ) o ON o."productId" = p.id
      WHERE p."shopId" = ${shopId} AND (v.views > 0 OR o.sold > 0)
      ORDER BY sales DESC, views DESC, p.id LIMIT 10`;
    const districts = await sql<{ district: string; delivered: number; returned: number }[]>`
      SELECT district, (count(*) FILTER (WHERE status = 'delivered'))::int AS delivered, (count(*) FILTER (WHERE status = 'returned'))::int AS returned
      FROM orders WHERE "shopId" = ${shopId} AND status IN ('delivered', 'returned') AND "createdAt" >= ${since}
      GROUP BY district ORDER BY count(*) DESC, district LIMIT 15`;
    // Only finished parcels: an order still on its way is not money yet.
    const [money] = await sql<{ delivered: number; products: bigint; delivery: bigint; discounts: bigint; courier: bigint; returned: number; cost: bigint; unknown: bigint }[]>`
      WITH done AS (
        SELECT id, status, subtotal, "deliveryCharge", discount FROM orders
        WHERE "shopId" = ${shopId} AND status IN ('delivered', 'returned') AND "createdAt" >= ${since}
      ), bought AS (SELECT * FROM done WHERE status = 'delivered')
      SELECT (SELECT count(*) FROM bought)::int AS delivered,
        (SELECT count(*) FROM done WHERE status = 'returned')::int AS returned,
        (SELECT coalesce(sum(subtotal), 0) FROM bought) AS products,
        (SELECT coalesce(sum("deliveryCharge"), 0) FROM bought) AS delivery,
        (SELECT coalesce(sum(discount), 0) FROM bought) AS discounts,
        (SELECT coalesce(sum(s.charge), 0) FROM shipments s JOIN done d ON d.id = s."orderId" WHERE s.status IN ('delivered', 'returned')) AS courier,
        (SELECT coalesce(sum(i.quantity::bigint * i."unitCost"), 0) FROM order_items i JOIN bought b ON b.id = i."orderId") AS cost,
        (SELECT coalesce(sum(i.quantity), 0) FROM order_items i JOIN bought b ON b.id = i."orderId" WHERE i."unitCost" IS NULL) AS unknown`;
    const hours = await busyHours(this.prisma, shopId, since);
    const [buyers] = await sql<{ first: number; again: number }[]>`
      SELECT (count(*) FILTER (WHERE c."createdAt" >= ${since}))::int AS first, (count(*) FILTER (WHERE c."createdAt" < ${since}))::int AS again
      FROM customers c WHERE c."shopId" = ${shopId} AND EXISTS (SELECT 1 FROM orders o WHERE o."customerId" = c.id AND o.status <> 'cancelled' AND o."createdAt" >= ${since})`;
    const sold = await this.prisma.order.groupBy({ by: ['postId'], where: { ...live, postId: { not: null } }, _count: true, _sum: { total: true } });
    const posts = await this.prisma.post.findMany({
      where: { shopId, OR: [{ id: { in: sold.map((s) => s.postId!) } }, { visits: { gt: 0 }, createdAt: { gte: since } }] },
      select: { id: true, visits: true, caption: true, product: { select: { name: true } } },
    });

    const list = Array.from({ length: days }, (_, i) => {
      const day = dhakaDay(days - 1 - i);
      const o = orderDays.find((d) => d.day === day);
      return { day, visitors: visitDays.find((d) => d.day === day)?.visitors ?? 0, orders: o?.orders ?? 0, sales: Number(o?.sales ?? 0) };
    });
    const total = (inside: (day: string) => boolean) => {
      const [v, o] = [visitDays.filter((d) => inside(d.day)), orderDays.filter((d) => inside(d.day))];
      return {
        visitors: v.reduce((n, d) => n + d.visitors, 0),
        starts: v.reduce((n, d) => n + d.starts, 0),
        orders: o.reduce((n, d) => n + d.orders, 0),
        shopOrders: o.reduce((n, d) => n + d.shopOrders, 0),
        sales: o.reduce((n, d) => n + Number(d.sales), 0),
      };
    };
    return {
      inPlan: true,
      from,
      to,
      now: total((d) => d >= from),
      before: total((d) => d < from),
      days: list,
      sources,
      products: products.map((p) => ({ ...p, sales: Number(p.sales) })),
      posts: posts
        .map((p) => {
          const s = sold.find((x) => x.postId === p.id);
          return { id: p.id, name: p.product?.name ?? p.caption.slice(0, 60), visits: p.visits, orders: s?._count ?? 0, sales: s?._sum.total ?? 0 };
        })
        .sort((a, b) => b.sales - a.sales || b.visits - a.visits)
        .slice(0, 10),
      districts,
      money: {
        delivered: money!.delivered,
        returned: money!.returned,
        products: Number(money!.products),
        delivery: Number(money!.delivery),
        discounts: Number(money!.discounts),
        courier: Number(money!.courier),
        cost: Number(money!.cost),
        unknown: Number(money!.unknown),
      },
      hours,
      buyers: buyers ?? { first: 0, again: 0 },
    };
  }
}
