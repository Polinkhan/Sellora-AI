import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module';
import { SwitchesModule } from './admin/switches.service';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { ChecksModule } from './checks/checks.module';
import { ClosingModule } from './closing/closing.module';
import { CodesModule } from './codes/codes.service';
import { CouriersModule } from './couriers/couriers.module';
import { CreditsModule } from './credits/credits.service';
import { HealthController } from './health/health.controller';
import { JobsModule } from './jobs/jobs.service';
import { MediaModule } from './media/media.module';
import { BillingModule } from './billing/billing.module';
import { DiscountsModule } from './discounts/discounts.module';
import { DomainsModule } from './domains/domains.module';
import { EmailModule } from './email/email';
import { MetaModule } from './meta/meta.module';
import { OrdersModule } from './orders/orders.module';
import { PagesModule } from './pages/pages.module';
import { PeopleModule } from './people/people.module';
import { PlansModule } from './plans/plans.service';
import { PostsModule } from './posts/posts.module';
import { PrismaModule } from './prisma/prisma.service';
import { ProductsModule } from './products/products.module';
import { CampaignsModule } from './campaigns/campaigns.module';
import { ReportsModule } from './reports/reports.module';
import { ReviewsModule } from './reviews/reviews.module';
import { ShopsModule } from './shops/shops.module';
import { SmsModule } from './sms/sms';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    SmsModule,
    EmailModule,
    CodesModule,
    PlansModule,
    SwitchesModule,
    CreditsModule,
    JobsModule,
    PeopleModule,
    AuthModule,
    ShopsModule,
    MediaModule,
    ProductsModule,
    ChecksModule,
    CouriersModule,
    DiscountsModule,
    ReviewsModule,
    OrdersModule,
    PagesModule,
    AiModule,
    PostsModule,
    MetaModule,
    BillingModule,
    DomainsModule,
    ClosingModule,
    ReportsModule,
    CampaignsModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
