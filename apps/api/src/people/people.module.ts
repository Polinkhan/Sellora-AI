import { Body, Controller, Delete, Get, Header, HttpCode, Module, Param, Patch, Post, Query, StreamableFile, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  EXPORTS,
  inviteStaffSchema,
  listCustomersSchema,
  staffRoleSchema,
  type ExportKind,
  type InviteStaffInput,
  type ListCustomersInput,
  type StaffRole,
} from '@sellora/shared';
import { z } from 'zod';
import { CurrentUser, SessionGuard } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { ZodPipe } from '../common/zod.pipe';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { CustomersService } from './customers.service';
import { ExportService } from './export.service';
import { StaffService } from './staff.service';

@Controller('shops/:shopId/customers')
@ShopMemberOnly()
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  list(@ShopId() shopId: string, @Query(new ZodPipe(listCustomersSchema)) query: ListCustomersInput) {
    return this.customers.list(shopId, query);
  }

  @Get(':id')
  get(@ShopId() shopId: string, @Param('id') id: string) {
    return this.customers.get(shopId, id);
  }

  @Post(':id/offers/stop')
  @HttpCode(200)
  stopOffers(@ShopId() shopId: string, @Param('id') id: string) {
    return this.customers.stopOffers(shopId, id);
  }
}

@Controller('shops/:shopId/export')
@ShopMemberOnly()
@Roles('owner', 'manager')
export class ExportController {
  constructor(private readonly exports: ExportService) {}

  @Get('all')
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  async all(@ShopId() shopId: string, @CurrentUser() user: User) {
    return new StreamableFile(await this.exports.all(shopId, user), { type: 'application/json' });
  }

  @Get(':kind')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Header('Content-Type', 'text/csv; charset=utf-8')
  csv(@ShopId() shopId: string, @CurrentUser() user: User, @Param('kind', new ZodPipe(z.enum(EXPORTS).exclude(['all']))) kind: Exclude<ExportKind, 'all'>) {
    return this.exports.csv(shopId, user, kind);
  }
}

/** Only the owner decides who can get into the shop. */
@Controller('shops/:shopId/staff')
@ShopMemberOnly()
@Roles('owner')
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  list(@ShopId() shopId: string) {
    return this.staff.list(shopId);
  }

  @Post('invites')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  invite(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(inviteStaffSchema)) body: InviteStaffInput) {
    return this.staff.invite(shopId, user, body);
  }

  @Delete('invites/:id')
  cancel(@ShopId() shopId: string, @Param('id') id: string) {
    return this.staff.cancelInvite(shopId, id);
  }

  @Patch(':id')
  role(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string, @Body(new ZodPipe(staffRoleSchema)) body: { role: StaffRole }) {
    return this.staff.setRole(shopId, user, id, body.role);
  }

  @Delete(':id')
  remove(@ShopId() shopId: string, @CurrentUser() user: User, @Param('id') id: string) {
    return this.staff.remove(shopId, user, id);
  }
}

/** Invitations sent to the signed-in person's phone. */
@Controller('invites')
@UseGuards(SessionGuard)
export class InvitesController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  mine(@CurrentUser() user: User) {
    return this.staff.mine(user);
  }

  @Post(':id/accept')
  @HttpCode(204)
  accept(@CurrentUser() user: User, @Param('id') id: string) {
    return this.staff.answer(user, id, true);
  }

  @Post(':id/decline')
  @HttpCode(204)
  decline(@CurrentUser() user: User, @Param('id') id: string) {
    return this.staff.answer(user, id, false);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [CustomersController, ExportController, StaffController, InvitesController],
  providers: [CustomersService, ExportService, StaffService],
})
export class PeopleModule {}
