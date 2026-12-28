import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import { checkDiscountSchema, createDiscountSchema, updateDiscountSchema, type CheckDiscountInput, type CreateDiscountInput } from '@sellora/shared';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { DiscountsService } from './discounts.service';

@Controller('shops/:shopId/discounts')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class DiscountsController {
  constructor(private readonly discounts: DiscountsService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.discounts.list(shopId);
  }

  @Post()
  create(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(createDiscountSchema)) body: CreateDiscountInput) {
    return this.discounts.create(shopId, user, body);
  }

  @Patch(':id')
  update(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(updateDiscountSchema)) { active }: { active: boolean }) {
    return this.discounts.setActive(shopId, id, active);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@ShopId() shopId: string, @Param('id') id: string) {
    return this.discounts.remove(shopId, id);
  }
}

@Controller('public/shops/:subdomain/promo')
export class PublicDiscountsController {
  constructor(private readonly discounts: DiscountsService) {}

  /** The limit keeps people from guessing codes. */
  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  check(@Param('subdomain') subdomain: string, @Body(new ZodPipe(checkDiscountSchema)) body: CheckDiscountInput) {
    return this.discounts.check(subdomain, body);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [DiscountsController, PublicDiscountsController],
  providers: [DiscountsService],
  exports: [DiscountsService],
})
export class DiscountsModule {}
