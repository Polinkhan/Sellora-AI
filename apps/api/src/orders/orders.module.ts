import { Body, Controller, Get, HttpCode, Ip, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  bulkMoveSchema,
  editOrderSchema,
  listOrdersSchema,
  manualOrderSchema,
  moveOrderSchema,
  printSchema,
  storefrontOrderSchema,
  trackOrderSchema,
  type BulkMoveInput,
  type EditOrderInput,
  type ListOrdersInput,
  type ManualOrderInput,
  type MoveOrderInput,
  type StorefrontOrderInput,
  type TrackOrderInput,
} from '@sellora/shared';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ChecksModule } from '../checks/checks.module';
import { ZodPipe } from '../common/zod.pipe';
import { DiscountsModule } from '../discounts/discounts.module';
import { ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { OrdersService } from './orders.service';

@Controller('shops/:shopId')
@ShopMemberOnly()
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get('overview')
  overview(@ShopId() shopId: string) {
    return this.orders.overview(shopId);
  }

  @Get('orders')
  list(@ShopId() shopId: string, @Query(new ZodPipe(listOrdersSchema)) query: ListOrdersInput) {
    return this.orders.list(shopId, query);
  }

  @Get('orders/print')
  print(@ShopId() shopId: string, @Query(new ZodPipe(printSchema)) { ids }: { ids: string[] }) {
    return this.orders.forPrinting(shopId, ids);
  }

  @Post('orders/bulk/status')
  @HttpCode(200)
  moveMany(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(bulkMoveSchema)) body: BulkMoveInput) {
    return this.orders.moveMany(shopId, user, body);
  }

  @Get('orders/:id')
  get(@ShopId() shopId: string, @Param('id') id: string) {
    return this.orders.get(shopId, id);
  }

  @Post('orders')
  async create(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Body(new ZodPipe(manualOrderSchema)) body: ManualOrderInput,
  ) {
    const order = await this.orders.place(shopId, body, { source: 'manual', actor: user });
    return this.orders.get(shopId, order.id);
  }

  @Patch('orders/:id')
  edit(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(editOrderSchema)) body: EditOrderInput) {
    return this.orders.edit(shopId, user, id, body);
  }

  @Post('orders/:id/status')
  @HttpCode(200)
  move(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(new ZodPipe(moveOrderSchema)) body: MoveOrderInput,
  ) {
    return this.orders.move(shopId, user, id, body);
  }
}

@Controller('public/shops/:subdomain/orders')
export class PublicOrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** The buyer's browser calls this directly, so the limit is per buyer. */
  @Post()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  place(@Param('subdomain') subdomain: string, @Ip() ip: string, @Body(new ZodPipe(storefrontOrderSchema)) body: StorefrontOrderInput) {
    return this.orders.placeFromStorefront(subdomain, body, ip);
  }

  /** A wrong number and a wrong phone get the same answer, and few tries. */
  @Post('track')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  track(@Param('subdomain') subdomain: string, @Body(new ZodPipe(trackOrderSchema)) body: TrackOrderInput) {
    return this.orders.track(subdomain, body);
  }
}

@Module({
  imports: [AuthModule, ChecksModule, DiscountsModule],
  controllers: [OrdersController, PublicOrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
