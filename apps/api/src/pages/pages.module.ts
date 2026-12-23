import { Body, Controller, Delete, Get, Module, Param, Post, Put } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import { pageSpecSchema, type PageSpec } from '@sellora/shared';
import { z } from 'zod';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { ProductsModule } from '../products/products.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { ShopsModule } from '../shops/shops.module';
import { PagesService } from './pages.service';

const bodySchema = z.object({ spec: pageSpecSchema });
type SpecBody = { spec: PageSpec };

/** :key is "home" or a product id. */
@Controller('shops/:shopId/pages')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class PagesController {
  constructor(private readonly pages: PagesService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.pages.list(shopId);
  }

  @Get(':key')
  get(@ShopId() shopId: string, @Param('key') key: string) {
    return this.pages.forEditor(shopId, key);
  }

  @Put(':key/draft')
  saveDraft(@ShopId() shopId: string, @Param('key') key: string, @Body(new ZodPipe(bodySchema)) body: SpecBody) {
    return this.pages.saveDraft(shopId, key, body.spec);
  }

  @Post(':key/publish')
  publish(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Param('key') key: string,
    @Body(new ZodPipe(bodySchema)) body: SpecBody,
  ) {
    return this.pages.publish(shopId, user, key, body.spec);
  }

  @Delete(':key')
  unpublish(@ShopId() shopId: string, @CurrentUser() user: User, @Param('key') key: string) {
    return this.pages.unpublish(shopId, user, key);
  }

  @Get(':key/versions')
  versions(@ShopId() shopId: string, @Param('key') key: string) {
    return this.pages.versions(shopId, key);
  }

  @Get(':key/versions/:id')
  version(@ShopId() shopId: string, @Param('key') key: string, @Param('id') id: string) {
    return this.pages.version(shopId, key, id);
  }
}

@Controller('public/shops/:subdomain/pages')
@SkipThrottle()
export class PublicPagesController {
  constructor(private readonly pages: PagesService) {}

  @Get('home')
  home(@Param('subdomain') subdomain: string) {
    return this.pages.publicPage(subdomain);
  }

  @Get('products/:slug')
  product(@Param('subdomain') subdomain: string, @Param('slug') slug: string) {
    return this.pages.publicPage(subdomain, slug);
  }
}

@Module({
  imports: [AuthModule, ProductsModule, ShopsModule],
  controllers: [PagesController, PublicPagesController],
  providers: [PagesService],
  exports: [PagesService],
})
export class PagesModule {}
