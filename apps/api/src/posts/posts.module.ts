import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import type { User } from '@sellora/db';
import { calendarMonthSchema, createPostSchema, postImageSchema, updatePostSchema, type CreatePostInput, type PostImageInput, type UpdatePostInput } from '@sellora/shared';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { MediaModule } from '../media/media.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { ShopsModule } from '../shops/shops.module';
import { PostsService } from './posts.service';

@Controller('shops/:shopId/posts')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class PostsController {
  constructor(private readonly posts: PostsService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.posts.list(shopId);
  }

  @Get('calendar')
  calendar(@ShopId() shopId: string, @Query(new ZodPipe(calendarMonthSchema)) { month }: { month: string }) {
    return this.posts.calendar(shopId, month);
  }

  @Post()
  create(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(createPostSchema)) body: CreatePostInput) {
    return this.posts.create(shopId, user, body.productId);
  }

  @Get(':id')
  get(@ShopId() shopId: string, @Param('id') id: string) {
    return this.posts.get(shopId, id);
  }

  @Patch(':id')
  update(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(updatePostSchema)) body: UpdatePostInput) {
    return this.posts.update(shopId, id, body);
  }

  @Delete(':id')
  remove(@ShopId() shopId: string, @Param('id') id: string) {
    return this.posts.remove(shopId, id);
  }

  @Post(':id/images')
  @HttpCode(200)
  addImage(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(postImageSchema)) body: PostImageInput) {
    return this.posts.drawInto(shopId, id, body);
  }

  @Put(':id/images/:imageId')
  changeImage(@ShopId() shopId: string, @Param('id') id: string, @Param('imageId') imageId: string, @Body(new ZodPipe(postImageSchema)) body: PostImageInput) {
    return this.posts.drawInto(shopId, id, body, imageId);
  }
}

@Module({
  imports: [AuthModule, MediaModule, ShopsModule],
  controllers: [PostsController],
  providers: [PostsService],
  exports: [PostsService],
})
export class PostsModule {}
