import { ClosingModule } from '../closing/closing.module';
import { BadRequestException, Body, Controller, Get, HttpCode, Injectable, Module, NotFoundException, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Admin } from '@sellora/db';
import {
  DAY_MS,
  PLANS,
  SWITCH_KEYS,
  adminExtendSchema,
  adminGiftSchema,
  adminLoginSchema,
  adminNoteSchema,
  adminPasswordSchema,
  adminPlanSchema,
  adminSwitchSchema,
  reportSchema,
  type AdminExtendInput,
  type AdminGiftInput,
  type AdminLoginInput,
  type AdminNoteInput,
  type AdminPasswordInput,
  type AdminPlanInput,
  type AdminSwitchInput,
  type ReportInput,
  type SwitchKey,
} from '@sellora/shared';
import type { Request, Response } from 'express';
import { AuthModule } from '../auth/auth.module';
import { HumanCheck } from '../auth/human';
import { BillingModule } from '../billing/billing.module';
import { OPEN } from '../common/open';
import { ZodPipe } from '../common/zod.pipe';
import { ADMIN_COOKIE, ADMIN_SESSION_DAYS, config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { AdminAuthService, AdminGuard, CurrentAdmin } from './admin-auth';
import { AdminService } from './admin.service';
import { SwitchesService } from './switches.service';

const REPORTS_PER_SHOP_DAY = 30;

const page = (raw?: string) => Math.max(1, Math.min(10_000, Number.parseInt(raw ?? '1', 10) || 1));
const oneOf = <T extends string>(raw: string | undefined, allowed: readonly T[]): T | undefined => allowed.find((a) => a === raw);

const COOKIE = { httpOnly: true, sameSite: 'strict', path: '/v1/admin' } as const;

@Controller('admin')
export class AdminLoginController {
  constructor(
    private readonly auth: AdminAuthService,
    private readonly human: HumanCheck,
  ) {}

  /** Few tries, because a password can be guessed for as long as it exists. */
  @Post('login')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 15 * 60_000 } })
  async login(@Body(new ZodPipe(adminLoginSchema)) body: AdminLoginInput, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.human.require(body.human, req.ip);
    const token = await this.auth.login(body.email, body.password);
    res.cookie(ADMIN_COOKIE, token, { ...COOKIE, secure: config().NODE_ENV === 'production', maxAge: ADMIN_SESSION_DAYS * DAY_MS });
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[ADMIN_COOKIE]);
    res.clearCookie(ADMIN_COOKIE, COOKIE);
  }
}

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly auth: AdminAuthService,
    private readonly switches: SwitchesService,
  ) {}

  @Get('me')
  me(@CurrentAdmin() { email }: Admin) {
    return { email };
  }

  @Post('password')
  @HttpCode(204)
  @Throttle({ default: { limit: 10, ttl: 15 * 60_000 } })
  async changePassword(@CurrentAdmin() admin: Admin, @Body(new ZodPipe(adminPasswordSchema)) body: AdminPasswordInput, @Req() req: Request) {
    await this.auth.changePassword(admin, req.cookies?.[ADMIN_COOKIE], body.current, body.next);
  }

  @Get('overview')
  overview() {
    return this.admin.overview();
  }

  @Get('shops')
  shops(@Query('q') q?: string, @Query('status') status?: string, @Query('plan') plan?: string, @Query('page') p?: string) {
    return this.admin.shops({ q: typeof q === 'string' ? q.slice(0, 80) : undefined, status: oneOf(status, ['trial', 'active', 'grace', 'expired', 'suspended']), plan: oneOf(plan, PLANS), page: page(p) });
  }

  @Get('shops/:id')
  shop(@Param('id') id: string) {
    return this.admin.shop(id);
  }

  @Post('shops/:id/suspend')
  @HttpCode(200)
  suspend(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.setSuspended(user, id, true, note);
  }

  @Post('shops/:id/reactivate')
  @HttpCode(200)
  reactivate(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.setSuspended(user, id, false, note);
  }

  @Post('shops/:id/delete')
  @HttpCode(200)
  scheduleDeletion(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.scheduleDeletion(user, id, note);
  }

  @Post('shops/:id/keep')
  @HttpCode(200)
  cancelDeletion(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.cancelDeletion(user, id, note);
  }

  @Post('shops/:id/extend')
  @HttpCode(200)
  extend(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminExtendSchema)) body: AdminExtendInput) {
    return this.admin.extend(user, id, body);
  }

  @Post('shops/:id/plan')
  @HttpCode(200)
  plan(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminPlanSchema)) body: AdminPlanInput) {
    return this.admin.setPlan(user, id, body);
  }

  @Post('shops/:id/credits')
  @HttpCode(200)
  credits(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminGiftSchema)) body: AdminGiftInput) {
    return this.admin.gift(user, id, body);
  }

  @Get('payments')
  payments(@Query('status') status?: string, @Query('page') p?: string) {
    return this.admin.payments(oneOf(status, ['pending', 'paid', 'failed', 'cancelled', 'review', 'refunded']), page(p));
  }

  @Post('payments/:id/approve')
  @HttpCode(200)
  approve(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.approve(user, id, note);
  }

  @Post('payments/:id/refund')
  @HttpCode(200)
  refund(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.refund(user, id, note);
  }

  @Get('ai')
  ai() {
    return this.admin.ai();
  }

  @Get('reports')
  reports(@Query('closed') closed?: string) {
    return this.admin.reports(closed !== 'true');
  }

  @Post('reports/:id/close')
  @HttpCode(200)
  close(@CurrentAdmin() user: Admin, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.closeReport(user, id, note);
  }

  @Get('switches')
  list() {
    return this.switches.list();
  }

  @Put('switches/:key')
  set(@CurrentAdmin() user: Admin, @Param('key') raw: string, @Body(new ZodPipe(adminSwitchSchema)) { off, note }: AdminSwitchInput) {
    const key = oneOf<SwitchKey>(raw, SWITCH_KEYS);
    if (!key) throw new BadRequestException({ error: 'unknown_switch', message: 'There is no such switch.' });
    return this.admin.setSwitch(user, key, off, note);
  }

  @Get('log')
  log(@Query('page') p?: string) {
    return this.admin.history(page(p));
  }
}

/** "Report this shop" on every storefront. */
@Controller('public/shops/:subdomain/reports')
export class ReportsController {
  constructor(private readonly prisma: PrismaService) {}

  @Post()
  @HttpCode(204)
  @Throttle({ default: { limit: 5, ttl: 10 * 60_000 } })
  async report(@Param('subdomain') subdomain: string, @Body(new ZodPipe(reportSchema)) body: ReportInput) {
    const shop = await this.prisma.shop.findFirst({ where: { subdomain: subdomain.toLowerCase(), ...OPEN }, select: { id: true } });
    if (!shop) throw new NotFoundException({ error: 'shop_not_found' });
    // A flood tells us nothing new after the first thirty.
    const today = await this.prisma.report.count({ where: { shopId: shop.id, createdAt: { gte: new Date(Date.now() - DAY_MS) } } });
    if (today < REPORTS_PER_SHOP_DAY) await this.prisma.report.create({ data: { shopId: shop.id, ...body } });
  }
}

@Module({
  imports: [AuthModule, BillingModule, ClosingModule],
  controllers: [AdminLoginController, AdminController, ReportsController],
  providers: [AdminService, AdminAuthService, AdminGuard],
})
export class AdminModule {}
