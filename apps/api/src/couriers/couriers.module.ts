import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  CONNECTABLE,
  bookSchema,
  bulkBookSchema,
  connectCourierSchema,
  courierSettingsSchema,
  manualShipmentSchema,
  type BookInput,
  type BulkBookInput,
  type ConnectCourierInput,
  type ConnectableCourier,
  type CourierSettingsInput,
  type ManualShipmentInput,
} from '@sellora/shared';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { OrdersModule } from '../orders/orders.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { CouriersService } from './couriers.service';

const Provider = () => Param('provider', new ZodPipe(z.enum(CONNECTABLE)));

@Controller('shops/:shopId/couriers')
@ShopMemberOnly()
export class CouriersController {
  constructor(private readonly couriers: CouriersService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.couriers.accounts(shopId);
  }

  @Post()
  @Roles('owner', 'manager')
  connect(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(connectCourierSchema)) body: ConnectCourierInput) {
    return this.couriers.connect(shopId, user, body);
  }

  @Patch(':provider')
  @Roles('owner', 'manager')
  update(@ShopId() shopId: string, @Provider() provider: ConnectableCourier, @Body(new ZodPipe(courierSettingsSchema)) body: CourierSettingsInput) {
    return this.couriers.update(shopId, provider, body);
  }

  @Delete(':provider')
  @Roles('owner', 'manager')
  disconnect(@ShopId() shopId: string, @CurrentUser() user: User, @Provider() provider: ConnectableCourier) {
    return this.couriers.disconnect(shopId, user, provider);
  }

  @Get(':provider/webhook')
  @Roles('owner', 'manager')
  webhook(@ShopId() shopId: string, @Provider() provider: ConnectableCourier) {
    return this.couriers.webhook(shopId, provider);
  }

  @Get(':provider/areas')
  areas(@ShopId() shopId: string, @Provider() provider: ConnectableCourier, @Query('district') district = '') {
    return this.couriers.areas(shopId, provider, district);
  }
}

@Controller('shops/:shopId/orders')
@ShopMemberOnly()
export class ShipmentsController {
  constructor(private readonly couriers: CouriersService) {}

  @Post('bulk/book')
  @HttpCode(200)
  bookMany(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(bulkBookSchema)) body: BulkBookInput) {
    return this.couriers.bookMany(shopId, user, body);
  }

  @Post(':id/shipments')
  book(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(bookSchema)) body: BookInput) {
    return this.couriers.book(shopId, user, id, body);
  }

  @Post(':id/shipments/manual')
  manual(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(manualShipmentSchema)) body: ManualShipmentInput) {
    return this.couriers.addManual(shopId, user, id, body);
  }

  @Post(':id/shipments/refresh')
  @HttpCode(200)
  refresh(@ShopId() shopId: string, @Param('id') id: string) {
    return this.couriers.refresh(shopId, id);
  }

  @Delete(':id/shipments/:shipmentId')
  cancel(@ShopId() shopId: string, @Param('id') id: string, @Param('shipmentId') shipmentId: string) {
    return this.couriers.cancel(shopId, id, shipmentId);
  }
}

/** Pathao checks a new webhook address by expecting this fixed value back. It isn't a secret. */
const PATHAO_HANDSHAKE = 'f3992ecc-59da-4cbe-a049-a13da2018d51';

@Controller('webhooks/couriers')
@SkipThrottle()
export class CourierWebhooksController {
  constructor(private readonly couriers: CouriersService) {}

  @Post(':key')
  async receive(@Param('key') key: string, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const { provider } = await this.couriers.webhookReceived(key, body && typeof body === 'object' ? (body as Record<string, unknown>) : {});
    if (provider === 'pathao') res.status(202).setHeader('X-Pathao-Merchant-Webhook-Integration-Secret', PATHAO_HANDSHAKE);
    else res.status(200);
    return { status: 'success', message: 'Received' };
  }
}

@Module({
  imports: [AuthModule, OrdersModule],
  // Shipments first: "orders/bulk/book" must not be read as an order's id.
  controllers: [CouriersController, ShipmentsController, CourierWebhooksController],
  providers: [CouriersService],
  exports: [CouriersService],
})
export class CouriersModule {}
