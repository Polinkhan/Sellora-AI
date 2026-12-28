import { Body, Controller, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { listReviewsSchema, updateReviewSchema, writeReviewSchema, type ListReviewsInput, type UpdateReviewInput, type WriteReviewInput } from '@sellora/shared';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { ReviewsService } from './reviews.service';

@Controller('shops/:shopId/reviews')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class ReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Get()
  list(@ShopId() shopId: string, @Query(new ZodPipe(listReviewsSchema)) query: ListReviewsInput) {
    return this.reviews.list(shopId, query);
  }

  @Patch(':id')
  update(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(updateReviewSchema)) body: UpdateReviewInput) {
    return this.reviews.update(shopId, id, body);
  }
}

@Controller('public/shops/:subdomain/reviews')
export class PublicReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  @Post()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  write(@Param('subdomain') subdomain: string, @Body(new ZodPipe(writeReviewSchema)) body: WriteReviewInput) {
    return this.reviews.write(subdomain, body);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [ReviewsController, PublicReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
