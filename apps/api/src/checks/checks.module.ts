import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  blockSchema,
  orderRulesSchema,
  saveIncompleteSchema,
  type BlockInput,
  type OrderRulesInput,
  type SaveIncompleteInput,
} from '@sellora/shared';
import { z } from 'zod';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { ChecksService } from './checks.service';
import { CleanupService } from './cleanup.service';
import { HistoryService } from './history.service';
import { IncompleteService } from './incomplete.service';

const calledSchema = z.object({ called: z.boolean() });

@Controller('shops/:shopId/checks')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class ChecksController {
  constructor(private readonly checks: ChecksService) {}

  @Get()
  get(@ShopId() shopId: string) {
    return this.checks.get(shopId);
  }

  @Patch()
  update(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Body(new ZodPipe(orderRulesSchema)) body: OrderRulesInput,
  ) {
    return this.checks.updateRules(shopId, user, body);
  }

  @Post('blocklist')
  block(@ShopId() shopId: string, @Body(new ZodPipe(blockSchema)) body: BlockInput) {
    return this.checks.block(shopId, body);
  }

  @Delete('blocklist/:id')
  unblock(@ShopId() shopId: string, @Param('id') id: string) {
    return this.checks.unblock(shopId, id);
  }
}

@Controller('shops/:shopId/incomplete')
@ShopMemberOnly()
export class IncompleteController {
  constructor(private readonly incomplete: IncompleteService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.incomplete.list(shopId);
  }

  @Get(':id')
  get(@ShopId() shopId: string, @Param('id') id: string) {
    return this.incomplete.get(shopId, id);
  }

  @Patch(':id')
  called(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(calledSchema)) body: { called: boolean }) {
    return this.incomplete.setCalled(shopId, id, body.called);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@ShopId() shopId: string, @Param('id') id: string) {
    return this.incomplete.remove(shopId, id);
  }
}

@Controller('public/shops/:subdomain/incomplete')
export class PublicIncompleteController {
  constructor(private readonly incomplete: IncompleteService) {}

  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  save(@Param('subdomain') subdomain: string, @Body(new ZodPipe(saveIncompleteSchema)) body: SaveIncompleteInput) {
    return this.incomplete.save(subdomain, body);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [ChecksController, IncompleteController, PublicIncompleteController],
  providers: [ChecksService, IncompleteService, HistoryService, CleanupService],
  exports: [HistoryService],
})
export class ChecksModule {}
