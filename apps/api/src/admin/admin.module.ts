import { ClosingModule } from '../closing/closing.module';
import { BadRequestException, Body, CanActivate, Controller, ExecutionContext, Get, HttpCode, Injectable, Module, NotFoundException, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  DAY_MS,
  PLANS,
  SWITCH_KEYS,
  adminExtendSchema,
  adminGiftSchema,
  adminNoteSchema,
  adminPlanSchema,
  adminSwitchSchema,
  reportSchema,
  type AdminExtendInput,
  type AdminGiftInput,
  type AdminNoteInput,
  type AdminPlanInput,
  type AdminSwitchInput,
  type ReportInput,
  type SwitchKey,
} from '@sellora/shared';
import { CurrentUser, SessionGuard, type AuthedRequest } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { BillingModule } from '../billing/billing.module';
import { OPEN } from '../common/open';
import { ZodPipe } from '../common/zod.pipe';
import { config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { AdminService } from './admin.service';
import { SwitchesService } from './switches.service';

const REPORTS_PER_SHOP_DAY = 30;

/** Only phones in PLATFORM_ADMINS. For anyone else these addresses don't exist. */
@Injectable()
class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { user } = context.switchToHttp().getRequest<AuthedRequest>();
    if (!user || !config().PLATFORM_ADMINS.includes(user.phone)) throw new NotFoundException();
    return true;
  }
}

const page = (raw?: string) => Math.max(1, Math.min(10_000, Number.parseInt(raw ?? '1', 10) || 1));
const oneOf = <T extends string>(raw: string | undefined, allowed: readonly T[]): T | undefined => allowed.find((a) => a === raw);

@Controller('admin')
@UseGuards(SessionGuard, AdminGuard)
export class AdminController {
  constructor(
    private readonly admin: AdminService,
    private readonly switches: SwitchesService,
  ) {}

  @Get('me')
  me(@CurrentUser() user: User) {
    return { phone: user.phone, name: user.name };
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
  suspend(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.setSuspended(user, id, true, note);
  }

  @Post('shops/:id/reactivate')
  @HttpCode(200)
  reactivate(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.setSuspended(user, id, false, note);
  }

  @Post('shops/:id/delete')
  @HttpCode(200)
  scheduleDeletion(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.scheduleDeletion(user, id, note);
  }

  @Post('shops/:id/keep')
  @HttpCode(200)
  cancelDeletion(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.cancelDeletion(user, id, note);
  }

  @Post('shops/:id/extend')
  @HttpCode(200)
  extend(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminExtendSchema)) body: AdminExtendInput) {
    return this.admin.extend(user, id, body);
  }

  @Post('shops/:id/plan')
  @HttpCode(200)
  plan(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminPlanSchema)) body: AdminPlanInput) {
    return this.admin.setPlan(user, id, body);
  }

  @Post('shops/:id/credits')
  @HttpCode(200)
  credits(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminGiftSchema)) body: AdminGiftInput) {
    return this.admin.gift(user, id, body);
  }

  @Get('payments')
  payments(@Query('status') status?: string, @Query('page') p?: string) {
    return this.admin.payments(oneOf(status, ['pending', 'paid', 'failed', 'cancelled', 'review', 'refunded']), page(p));
  }

  @Post('payments/:id/approve')
  @HttpCode(200)
  approve(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.approve(user, id, note);
  }

  @Post('payments/:id/refund')
  @HttpCode(200)
  refund(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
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
  close(@CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(adminNoteSchema)) { note }: AdminNoteInput) {
    return this.admin.closeReport(user, id, note);
  }

  @Get('switches')
  list() {
    return this.switches.list();
  }

  @Put('switches/:key')
  set(@CurrentUser() user: User, @Param('key') raw: string, @Body(new ZodPipe(adminSwitchSchema)) { off, note }: AdminSwitchInput) {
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
  controllers: [AdminController, ReportsController],
  providers: [AdminService, AdminGuard],
})
export class AdminModule {}
