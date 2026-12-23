import { Body, Controller, Get, HttpCode, Module, Param, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import { startAiJobSchema, type StartAiJobInput } from '@sellora/shared';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { config } from '../config';
import { MediaModule } from '../media/media.module';
import { PagesModule } from '../pages/pages.module';
import { PostsModule } from '../posts/posts.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { AiService } from './ai.service';
import { ImageProvider, LocalImages, PhotoroomImages } from './images';
import { ClaudeModel, SampleModel, TextModel } from './model';
import { Writer } from './writer';

@Controller('shops/:shopId/ai')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get()
  overview(@ShopId() shopId: string) {
    return this.ai.overview(shopId);
  }

  @Post('jobs')
  @HttpCode(202)
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  start(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(startAiJobSchema)) body: StartAiJobInput) {
    return this.ai.start(shopId, user, body);
  }

  @Get('jobs/:id')
  get(@ShopId() shopId: string, @Param('id') id: string) {
    return this.ai.get(shopId, id);
  }

  @Post('jobs/:id/used')
  @HttpCode(200)
  use(@ShopId() shopId: string, @Param('id') id: string) {
    return this.ai.use(shopId, id);
  }
}

@Module({
  imports: [AuthModule, MediaModule, PagesModule, PostsModule],
  controllers: [AiController],
  providers: [
    AiService,
    Writer,
    { provide: TextModel, useFactory: () => (config().AI_PROVIDER === 'claude' ? new ClaudeModel() : new SampleModel()) },
    { provide: ImageProvider, useFactory: () => (config().IMAGE_PROVIDER === 'photoroom' ? new PhotoroomImages() : new LocalImages()) },
  ],
  exports: [AiService, Writer],
})
export class AiModule {}
