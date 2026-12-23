import { Body, Controller, Get, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import type { User } from '@sellora/db';
import { audienceSchema, createCampaignSchema, type Audience, type CreateCampaignInput } from '@sellora/shared';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { MetaModule } from '../meta/meta.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { CampaignsService } from './campaigns.service';

@Controller('shops/:shopId/campaigns')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class CampaignsController {
  constructor(private readonly campaigns: CampaignsService) {}

  @Get()
  overview(@ShopId() shopId: string) {
    return this.campaigns.overview(shopId);
  }

  @Get('audience')
  audience(@ShopId() shopId: string, @Query(new ZodPipe(audienceSchema)) audience: Audience) {
    return this.campaigns.count(shopId, audience);
  }

  @Post()
  create(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(createCampaignSchema)) body: CreateCampaignInput) {
    return this.campaigns.create(shopId, user, body);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@ShopId() shopId: string, @Param('id') id: string) {
    return this.campaigns.cancel(shopId, id);
  }
}

@Module({ imports: [AuthModule, MetaModule], controllers: [CampaignsController], providers: [CampaignsService] })
export class CampaignsModule {}
