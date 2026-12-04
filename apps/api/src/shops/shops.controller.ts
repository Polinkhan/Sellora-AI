import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import type { User } from '@sellora/db';
import { createShopSchema, type CreateShopInput } from '@sellora/shared';
import { CurrentUser, SessionGuard } from '../auth/auth.guard';
import { ZodPipe } from '../common/zod.pipe';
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

@Controller('public/shops')
export class PublicShopsController {
  constructor(private readonly shops: ShopsService) {}

  @Get(':subdomain')
  bySubdomain(@Param('subdomain') subdomain: string) {
    return this.shops.publicBySubdomain(subdomain);
  }
}
