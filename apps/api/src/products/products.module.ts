import { Body, Controller, Get, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  PRODUCT_STATUSES,
  browseSchema,
  categoriesSchema,
  createProductSchema,
  importProductsSchema,
  updateProductSchema,
  type BrowseInput,
  type CategoriesInput,
  type CreateProductInput,
  type ImportProductsInput,
  type ProductStatus,
  type UpdateProductInput,
} from '@sellora/shared';
import { z } from 'zod';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { CategoriesService } from './categories.service';
import { ProductsService } from './products.service';

const listSchema = z.object({ status: z.enum(PRODUCT_STATUSES).optional() });

@Controller('shops/:shopId/products')
@ShopMemberOnly()
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@ShopId() shopId: string, @Query(new ZodPipe(listSchema)) query: { status?: ProductStatus }) {
    return this.products.list(shopId, query.status);
  }

  @Get(':id')
  get(@ShopId() shopId: string, @Param('id') id: string) {
    return this.products.get(shopId, id);
  }

  @Post('import')
  @Roles('owner', 'manager')
  importMany(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Body(new ZodPipe(importProductsSchema)) body: ImportProductsInput,
  ) {
    return this.products.importMany(shopId, user, body);
  }

  @Post()
  @Roles('owner', 'manager')
  create(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Body(new ZodPipe(createProductSchema)) body: CreateProductInput,
  ) {
    return this.products.create(shopId, user, body);
  }

  @Patch(':id')
  @Roles('owner', 'manager')
  update(
    @ShopId() shopId: string,
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body(new ZodPipe(updateProductSchema)) body: UpdateProductInput,
  ) {
    return this.products.update(shopId, user, id, body);
  }
}

@Controller('shops/:shopId/categories')
@ShopMemberOnly()
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.categories.list(shopId);
  }

  @Put()
  @Roles('owner', 'manager')
  save(@ShopId() shopId: string, @Body(new ZodPipe(categoriesSchema)) body: CategoriesInput) {
    return this.categories.save(shopId, body);
  }
}

/** Read by the storefront server on behalf of every buyer, so the per-IP limit doesn't apply. */
@Controller('public/shops/:subdomain/products')
@SkipThrottle()
export class PublicProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Param('subdomain') subdomain: string, @Query(new ZodPipe(browseSchema)) query: BrowseInput) {
    return this.products.publicList(subdomain, query);
  }

  @Get(':slug')
  get(@Param('subdomain') subdomain: string, @Param('slug') slug: string) {
    return this.products.publicGet(subdomain, slug);
  }
}

/** For the shop's sitemap: only the links, but all of them. */
@Controller('public/shops/:subdomain/product-links')
@SkipThrottle()
export class ProductLinksController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  list(@Param('subdomain') subdomain: string) {
    return this.products.publicLinks(subdomain);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [ProductsController, CategoriesController, PublicProductsController, ProductLinksController],
  providers: [ProductsService, CategoriesService],
  exports: [ProductsService],
})
export class ProductsModule {}
