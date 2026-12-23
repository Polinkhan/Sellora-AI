import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import { createShopSchema, shopSettingsSchema, type CreateShopInput, type ShopSettingsInput } from '@sellora/shared';
import { CurrentUser, SessionGuard } from '../auth/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from './shop.guard';
import { ShopsService } from './shops.service';

@Controller('shops')
export class ShopsController {
  constructor(private readonly shops: ShopsService) {}

  @Get('availability')
  availability(@Query('subdomain') subdomain = '') {
    return this.shops.availability(subdomain);
  }

  @Post()
  @UseGuards(SessionGuard)
  create(@CurrentUser() user: User, @Body(new ZodPipe(createShopSchema)) body: CreateShopInput) {
    return this.shops.create(user, body);
  }

  @Get('mine')
  @UseGuards(SessionGuard)
  mine(@CurrentUser() user: User) {
    return this.shops.mine(user.id);
  }
}

@Controller('shops/:shopId/settings')
@ShopMemberOnly()
export class ShopSettingsController {
  constructor(private readonly shops: ShopsService) {}

  @Get()
  get(@ShopId() shopId: string) {
    return this.shops.settings(shopId);
  }

  @Patch()
  @Roles('owner', 'manager')
  update(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Body(new ZodPipe(shopSettingsSchema)) body: ShopSettingsInput,
  ) {
    return this.shops.updateSettings(shopId, user, body);
  }
}

/** Read by the storefront server on behalf of every buyer, so the per-IP limit doesn't apply. */
@Controller('public/shops')
@SkipThrottle()
export class PublicShopsController {
  constructor(private readonly shops: ShopsService) {}

  @Get(':subdomain')
  bySubdomain(@Param('subdomain') subdomain: string) {
    return this.shops.publicBySubdomain(subdomain);
  }
}
