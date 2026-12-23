import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AuthModule } from './auth/auth.module';
import { ChecksModule } from './checks/checks.module';
import { CodesModule } from './codes/codes.service';
import { HealthController } from './health/health.controller';
import { MediaModule } from './media/media.module';
import { OrdersModule } from './orders/orders.module';
import { PagesModule } from './pages/pages.module';
import { PrismaModule } from './prisma/prisma.service';
import { ProductsModule } from './products/products.module';
import { ShopsModule } from './shops/shops.module';
import { SmsModule } from './sms/sms';

@Module({
  imports: [
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    SmsModule,
    CodesModule,
    AuthModule,
    ShopsModule,
    MediaModule,
    ProductsModule,
    ChecksModule,
    OrdersModule,
    PagesModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
