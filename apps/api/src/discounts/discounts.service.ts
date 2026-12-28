import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, type Discount, type User } from '@sellora/db';
import { cleanCode, dhakaDay, dhakaTime, discountAmount, type CheckDiscountInput, type CreateDiscountInput } from '@sellora/shared';
import { OPEN } from '../common/open';
import { PrismaService } from '../prisma/prisma.service';

type Tx = Prisma.TransactionClient;
/** Cancelled orders give their use back. */
const COUNTS = { status: { not: 'cancelled' } } satisfies Prisma.OrderWhereInput;
const DAY = 24 * 60 * 60_000;
const MAX_CODES = 200;

/** Codes sellers hand out for money off. What a code takes off is always worked out here, never in the browser. */
@Injectable()
export class DiscountsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(shopId: string) {
    const [discounts, used] = await Promise.all([
      this.prisma.discount.findMany({ where: { shopId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.order.groupBy({ by: ['discountId'], where: { shopId, discountId: { not: null }, ...COUNTS }, _count: true, _sum: { total: true, discount: true } }),
    ]);
    return discounts.map((d) => {
      const u = used.find((x) => x.discountId === d.id);
      return { ...view(d), orders: u?._count ?? 0, sales: u?._sum.total ?? 0, given: u?._sum.discount ?? 0 };
    });
  }

  async create(shopId: string, user: User, { endsOn, ...input }: CreateDiscountInput) {
    // The whole last day counts.
    const endsAt = endsOn ? new Date(dhakaTime(endsOn, 0).getTime() + DAY) : null;
    if (endsAt && endsOn! < dhakaDay(Date.now())) throw new BadRequestException({ error: 'invalid_input', fields: [{ field: 'endsOn', message: 'Choose today or a later day.' }] });
    if ((await this.prisma.discount.count({ where: { shopId } })) >= MAX_CODES) throw new ConflictException({ error: 'too_many', message: `A shop can have up to ${MAX_CODES} codes. Delete old ones first.` });
    try {
      const discount = await this.prisma.discount.create({ data: { ...input, value: input.kind === 'delivery' ? 0 : input.value, shopId, endsAt } });
      await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'discount.created', entity: 'discount', entityId: discount.id, data: { code: discount.code } } });
      return view(discount);
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new BadRequestException({ error: 'invalid_input', fields: [{ field: 'code', message: 'You already have this code.' }] });
      throw e;
    }
  }

  async setActive(shopId: string, id: string, active: boolean) {
    const { count } = await this.prisma.discount.updateMany({ where: { id, shopId }, data: { active } });
    if (!count) throw missing();
    return { active };
  }

  /** Orders keep the code they were made with. */
  async remove(shopId: string, id: string) {
    const { count } = await this.prisma.discount.deleteMany({ where: { id, shopId } });
    if (!count) throw missing();
  }

  /** For the order form: what a code gives. Whether this buyer used it before is only known when they order. */
  async check(subdomain: string, { code, subtotal }: CheckDiscountInput) {
    const shop = await this.prisma.shop.findFirst({ where: { subdomain: subdomain.toLowerCase(), ...OPEN }, select: { id: true } });
    if (!shop) throw new NotFoundException({ error: 'shop_not_found', message: 'This shop is not available.' });
    const { kind, value, minSubtotal } = await this.usable(this.prisma, shop.id, code, subtotal);
    return { code, kind, value, minSubtotal };
  }

  /** Call inside the order's transaction, after lockShop, so a code can't be used once too often. */
  async take(tx: Tx, shopId: string, typed: string, { subtotal, deliveryCharge, phone }: { subtotal: number; deliveryCharge: number; phone: string }) {
    const discount = await this.usable(tx, shopId, cleanCode(typed), subtotal);
    if (discount.oncePerBuyer && (await tx.order.count({ where: { shopId, discountId: discount.id, phone, ...COUNTS } }))) {
      throw refused('promo_used', 'You have used this code before.');
    }
    return { discount: discountAmount(discount, subtotal, deliveryCharge), discountId: discount.id, discountCode: discount.code };
  }

  private async usable(tx: Tx, shopId: string, code: string, subtotal: number): Promise<Discount> {
    const discount = await tx.discount.findUnique({ where: { shopId_code: { shopId, code } } });
    const over = !discount?.active || (discount.endsAt && discount.endsAt <= new Date());
    if (over || (discount.maxUses !== null && (await tx.order.count({ where: { shopId, discountId: discount.id, ...COUNTS } })) >= discount.maxUses)) {
      throw refused('promo_unknown', "This code doesn't work.");
    }
    if (subtotal < discount.minSubtotal) throw refused('promo_min', 'The order is too small for this code.', { min: discount.minSubtotal });
    return discount;
  }
}

const refused = (error: string, message: string, more = {}) => new BadRequestException({ error, message, ...more });
const missing = () => new NotFoundException({ error: 'discount_not_found', message: 'This code was deleted.' });

function view({ shopId: _shop, endsAt, ...d }: Discount) {
  return { ...d, /** The last day it works. */ endsOn: endsAt && dhakaDay(endsAt.getTime() - DAY), over: !!endsAt && endsAt <= new Date() };
}
