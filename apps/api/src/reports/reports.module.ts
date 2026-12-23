import { Body, Controller, Get, Headers, HttpCode, Module, Param, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { countVisitSchema, reportRangeSchema, type CountVisitInput, type ReportRangeInput } from '@sellora/shared';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { ReportsService } from './reports.service';

@Controller('shops/:shopId/reports')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  get(@ShopId() shopId: string, @Query(new ZodPipe(reportRangeSchema)) { days }: ReportRangeInput) {
    return this.reports.report(shopId, days);
  }
}

@Controller('public/shops/:subdomain/visits')
export class VisitsController {
  constructor(private readonly reports: ReportsService) {}

  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  count(@Param('subdomain') subdomain: string, @Body(new ZodPipe(countVisitSchema)) body: CountVisitInput, @Headers('user-agent') agent = '') {
    return this.reports.count(subdomain, body, agent);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [ReportsController, VisitsController],
  providers: [ReportsService],
  exports: [ReportsService],
})
export class ReportsModule {}
