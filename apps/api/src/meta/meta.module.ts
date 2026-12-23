import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Headers, HttpCode, Module, Param, Post, Put, Query, Req, Res, type RawBodyRequest } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  answerCommentSchema,
  botSwitchSchema,
  connectPagesSchema,
  connectWhatsappSchema,
  facebookSettingsSchema,
  finishFacebookSchema,
  publishPostSchema,
  replySchema,
  scheduleAllSchema,
  whatsappSettingsSchema,
  type AnswerCommentInput,
  type ConnectPagesInput,
  type ConnectWhatsappInput,
  type FacebookSettings,
  type FinishFacebookInput,
  type PublishPostInput,
  type ReplyInput,
  type ScheduleAllInput,
  type WhatsappSettings,
} from '@sellora/shared';
import { createHmac, randomBytes } from 'node:crypto';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/auth.guard';
import { AiModule } from '../ai/ai.module';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { config } from '../config';
import { MediaModule } from '../media/media.module';
import { OrdersModule } from '../orders/orders.module';
import { PostsModule } from '../posts/posts.module';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { ChannelsService, sameText } from './channels.service';
import { MessagesService } from './messages.service';
import { LiveMeta, MetaApi, MockMeta } from './meta-api';
import { PublishingService } from './publishing.service';
import { RepliesService } from './replies.service';
import { WebhooksService, type MetaEvent } from './webhooks.service';

@Controller('shops/:shopId/channels')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class ChannelsController {
  constructor(private readonly channels: ChannelsService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.channels.list(shopId);
  }

  @Post('facebook/login')
  @HttpCode(200)
  login(@ShopId() shopId: string, @CurrentUser() user: User) {
    return this.channels.loginUrl(shopId, user);
  }

  @Post('facebook/finish')
  @HttpCode(200)
  finish(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(finishFacebookSchema)) body: FinishFacebookInput) {
    return this.channels.finishLogin(shopId, user, body);
  }

  @Post('facebook/pages')
  connectPages(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(connectPagesSchema)) body: ConnectPagesInput) {
    return this.channels.connectPages(shopId, user, body);
  }

  @Post('whatsapp')
  connectWhatsapp(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(connectWhatsappSchema)) body: ConnectWhatsappInput) {
    return this.channels.connectWhatsapp(shopId, user, body);
  }

  @Put('whatsapp/settings')
  settings(@ShopId() shopId: string, @Body(new ZodPipe(whatsappSettingsSchema)) body: WhatsappSettings) {
    return this.channels.updateWhatsapp(shopId, body);
  }

  @Put(':id/replies')
  replies(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(facebookSettingsSchema)) body: FacebookSettings) {
    return this.channels.updateReplies(shopId, id, body);
  }

  @Delete(':id')
  disconnect(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string) {
    return this.channels.disconnect(shopId, user, id);
  }
}

@Controller('shops/:shopId/posts/schedule')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class ScheduleController {
  constructor(private readonly publishing: PublishingService) {}

  @Post()
  @HttpCode(200)
  all(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(scheduleAllSchema)) body: ScheduleAllInput) {
    return this.publishing.scheduleAll(shopId, user, body);
  }
}

@Controller('shops/:shopId/posts/:id')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class PublishingController {
  constructor(private readonly publishing: PublishingService) {}

  @Post('publish')
  @HttpCode(200)
  publish(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(publishPostSchema)) body: PublishPostInput) {
    return this.publishing.publish(shopId, user, id, body);
  }

  @Delete('publish')
  unschedule(@ShopId() shopId: string, @Param('id') id: string) {
    return this.publishing.unschedule(shopId, id);
  }
}

/** Everyone in the shop answers buyers, order handlers too. */
@Controller('shops/:shopId')
@ShopMemberOnly()
export class InboxController {
  constructor(
    private readonly messages: MessagesService,
    private readonly replies: RepliesService,
  ) {}

  @Get('inbox')
  inbox(@ShopId() shopId: string) {
    return this.messages.inbox(shopId);
  }

  @Get('inbox/unread')
  unread(@ShopId() shopId: string) {
    return this.messages.unread(shopId);
  }

  @Get('inbox/files/:messageId')
  async file(@ShopId() shopId: string, @Param('messageId') messageId: string, @Res() res: Response) {
    const { type, data } = await this.messages.file(shopId, messageId);
    // Buyers send these, so nothing in them may run in the console.
    const safe = /^(image\/(jpeg|png|webp)|audio\/[\w.+-]+|video\/(mp4|3gpp))/.test(type);
    res.set({
      'Content-Type': safe ? type : 'application/octet-stream',
      'Content-Disposition': safe ? 'inline' : 'attachment',
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, max-age=3600',
    });
    res.send(data);
  }

  @Get('comments')
  comments(@ShopId() shopId: string) {
    return this.replies.comments(shopId);
  }

  @Post('comments/:id/answer')
  @HttpCode(200)
  answer(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(answerCommentSchema)) { text }: AnswerCommentInput) {
    return this.replies.answerByHand(shopId, id, text);
  }

  @Post('comments/:id/done')
  @HttpCode(200)
  done(@ShopId() shopId: string, @Param('id') id: string) {
    return this.replies.done(shopId, id);
  }

  @Get('inbox/:id')
  thread(@ShopId() shopId: string, @Param('id') id: string) {
    return this.messages.thread(shopId, id);
  }

  @Post('inbox/:id/read')
  @HttpCode(200)
  read(@ShopId() shopId: string, @Param('id') id: string) {
    return this.messages.markRead(shopId, id);
  }

  @Post('inbox/:id/bot')
  @HttpCode(200)
  bot(@ShopId() shopId: string, @Param('id') id: string, @Body(new ZodPipe(botSwitchSchema)) { on }: { on: boolean }) {
    return this.messages.switchBot(shopId, id, on);
  }

  @Post('inbox/:id/messages')
  reply(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(replySchema)) { text }: ReplyInput) {
    return this.messages.reply(shopId, user, id, text);
  }

  @Get('orders/:id/messages')
  forOrder(@ShopId() shopId: string, @Param('id') id: string) {
    return this.messages.forOrder(shopId, id);
  }

  @Post('orders/:id/messages/ask')
  @HttpCode(200)
  ask(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string) {
    return this.messages.askToConfirm(shopId, user, id);
  }
}

@Controller('webhooks/meta')
@SkipThrottle()
export class MetaWebhooksController {
  constructor(
    private readonly webhooks: WebhooksService,
    private readonly channels: ChannelsService,
  ) {}

  /** Meta calls this once, when the address is entered in the app's settings. */
  @Get()
  verify(@Query('hub.mode') mode: string, @Query('hub.verify_token') token = '', @Query('hub.challenge') challenge = '') {
    const { META_VERIFY_TOKEN } = config();
    if (mode !== 'subscribe' || !META_VERIFY_TOKEN || !sameText(token, META_VERIFY_TOKEN)) throw new ForbiddenException();
    return challenge.replace(/[^\w-]/g, '');
  }

  @Post()
  @HttpCode(200)
  async receive(@Req() req: RawBodyRequest<Request>, @Headers('x-hub-signature-256') signature: string, @Body() body: MetaEvent) {
    if (!this.webhooks.signed(req.rawBody, signature)) throw new ForbiddenException();
    await this.webhooks.store('meta', body);
    return 'ok';
  }

  /** Someone removed our app from their Facebook account, or asked Meta to have their data deleted. */
  @Post('deauthorize')
  @HttpCode(200)
  async deauthorize(@Body('signed_request') request: unknown) {
    await this.channels.forgetUser(readSignedRequest(request));
    return { ok: true };
  }

  @Post('data-deletion')
  @HttpCode(200)
  async deleteData(@Body('signed_request') request: unknown) {
    await this.channels.forgetUser(readSignedRequest(request));
    const code = randomBytes(8).toString('hex');
    return { url: `${config().CONSOLE_URL}/data-deletion?code=${code}`, confirmation_code: code };
  }
}

function readSignedRequest(request: unknown): string {
  const [signature, payload] = typeof request === 'string' ? request.split('.') : [];
  if (signature && payload && sameText(signature.replace(/=+$/, ''), createHmac('sha256', config().META_APP_SECRET).update(payload).digest('base64url'))) {
    const { user_id } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { user_id?: string };
    if (user_id) return String(user_id);
  }
  throw new BadRequestException({ error: 'bad_signature' });
}

@Module({
  imports: [AiModule, AuthModule, MediaModule, OrdersModule, PostsModule],
  controllers: [ChannelsController, PublishingController, ScheduleController, InboxController, MetaWebhooksController],
  providers: [ChannelsService, PublishingService, MessagesService, RepliesService, WebhooksService, { provide: MetaApi, useFactory: () => (config().META_PROVIDER === 'live' ? new LiveMeta() : new MockMeta()) }],
  exports: [ChannelsService, MessagesService, WebhooksService, MetaApi],
})
export class MetaModule {}
