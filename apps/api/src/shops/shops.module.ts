import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PublicShopsController, ShopSettingsController, ShopsController } from './shops.controller';
import { ShopsService } from './shops.service';

@Module({
  imports: [AuthModule],
  controllers: [ShopsController, ShopSettingsController, PublicShopsController],
  providers: [ShopsService],
  exports: [ShopsService],
})
export class ShopsModule {}
