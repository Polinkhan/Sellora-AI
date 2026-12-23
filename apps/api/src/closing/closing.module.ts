import { Body, Controller, Delete, HttpCode, Module, Post, Res, UseGuards } from '@nestjs/common';
import type { User } from '@sellora/db';
import { closeShopSchema, type CloseShopInput } from '@sellora/shared';
import type { Response } from 'express';
import { CurrentUser, SessionGuard } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { SESSION_COOKIE } from '../config';
import { DomainsModule } from '../domains/domains.module';
import { MediaModule } from '../media/media.module';
import { MetaModule } from '../meta/meta.module';
import { Roles, ShopId, ShopMemberOnly, WorksWhenPaused } from '../shops/shop.guard';
import { ClosingService } from './closing.service';

@Controller('shops/:shopId')
@ShopMemberOnly()
@Roles('owner')
@WorksWhenPaused()
export class ClosingController {
  constructor(private readonly closing: ClosingService) {}

  @Post('close')
  @HttpCode(200)
  close(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(closeShopSchema)) { name }: CloseShopInput) {
    return this.closing.close(shopId, user, name);
  }

  @Post('reopen')
  @HttpCode(200)
  reopen(@ShopId() shopId: string, @CurrentUser() user: User) {
    return this.closing.reopen(shopId, user);
  }
}

@Controller('auth/me')
@UseGuards(SessionGuard)
export class AccountController {
  constructor(private readonly closing: ClosingService) {}

  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser() user: User, @Res({ passthrough: true }) res: Response) {
    await this.closing.deleteUser(user);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }
}

@Module({
  imports: [AuthModule, MetaModule, DomainsModule, MediaModule],
  controllers: [ClosingController, AccountController],
  providers: [ClosingService],
  exports: [ClosingService],
})
export class ClosingModule {}
