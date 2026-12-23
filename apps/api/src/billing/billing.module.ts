import { Body, Controller, Get, HttpCode, Logger, Module, NotFoundException, Param, Post, Put, Query, Req, Res } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import { checkoutSchema, formatTaka, nextPlanSchema, type CheckoutInput, type NextPlanInput } from '@sellora/shared';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { Roles, ShopId, ShopMemberOnly, WorksWhenPaused } from '../shops/shop.guard';
import { BillingService } from './billing.service';
import { MockPay, PayProvider, SslCommerz } from './payments';

/** Only the owner pays and changes the plan. */
@Controller('shops/:shopId/billing')
@ShopMemberOnly()
@Roles('owner')
@WorksWhenPaused()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get()
  overview(@ShopId() shopId: string) {
    return this.billing.overview(shopId);
  }

  @Post('checkout')
  checkout(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(checkoutSchema)) body: CheckoutInput) {
    return this.billing.checkout(shopId, user, body);
  }

  @Put('next')
  next(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(nextPlanSchema)) body: NextPlanInput) {
    return this.billing.chooseNext(shopId, user, body);
  }

  @Get('payments/:id')
  payment(@ShopId() shopId: string, @Param('id') id: string) {
    return this.billing.payment(shopId, id);
  }
}

/** Called by the payment company and by browsers coming back from it. Neither is believed: we ask the company. */
@Controller('billing')
@SkipThrottle()
export class PaymentReturnController {
  private readonly logger = new Logger('Billing');

  constructor(
    private readonly billing: BillingService,
    private readonly prisma: PrismaService,
    private readonly pay: PayProvider,
  ) {}

  @Post('ipn')
  @HttpCode(200)
  async ipn(@Body('tran_id') id: unknown) {
    if (typeof id === 'string') await this.settle(id);
    return 'ok';
  }

  @Post('return/:id')
  returned(@Param('id') id: string, @Res() res: Response) {
    return this.back(id, res);
  }

  @Get('return/:id')
  returnedByLink(@Param('id') id: string, @Res() res: Response) {
    return this.back(id, res);
  }

  private async back(id: string, res: Response) {
    const payment = await this.settle(id);
    // 303 turns the payment company's POST into a normal page load.
    res.redirect(303, `${config().CONSOLE_URL}/settings/plan${payment ? `?payment=${payment.id}` : ''}`);
  }

  /** An error here is not lost: the sweep asks again. */
  private settle(id: string) {
    return this.billing.settle(id).catch((e) => {
      this.logger.warn(`Payment ${id}: ${e}`);
      return this.prisma.payment.findUnique({ where: { id } });
    });
  }

  /** The pretend payment page. Exists only with PAYMENTS_PROVIDER=mock. */
  @Get('test-page/:id')
  async page(@Param('id') id: string, @Query('answer') answer: string | undefined, @Req() req: Request, @Res() res: Response) {
    const payment = config().PAYMENTS_PROVIDER === 'mock' ? await this.prisma.payment.findUnique({ where: { id } }) : null;
    if (!payment) throw new NotFoundException();
    if (answer) {
      (this.pay as MockPay).answers.set(id, answer === 'pay' ? { state: 'paid', amount: payment.amount, method: 'bKash (test)', reference: `TEST-${id}`, risky: false } : { state: 'failed' });
      return res.redirect(303, `${config().API_PUBLIC_URL}/v1/billing/return/${id}`);
    }
    res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'");
    const link = (a: string, text: string) => `<p><a href="${req.path}?answer=${a}">${text}</a></p>`;
    res.type('html').send(`<!doctype html><meta name="viewport" content="width=device-width"><title>Test payment</title><body style="font:18px system-ui;max-width:24rem;margin:4rem auto;padding:0 1rem"><h1>Test payment</h1><p>${formatTaka(payment.amount)}. No real money moves.</p>${link('pay', 'Pay with test bKash')}${link('fail', 'Let it fail')}</body>`);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [BillingController, PaymentReturnController],
  providers: [BillingService, { provide: PayProvider, useFactory: () => (config().PAYMENTS_PROVIDER === 'sslcommerz' ? new SslCommerz() : new MockPay()) }],
  exports: [BillingService, PayProvider],
})
export class BillingModule {}
