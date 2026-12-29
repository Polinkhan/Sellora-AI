import { Body, Controller, Get, HttpCode, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { User } from '@sellora/db';
import {
  profileSchema,
  requestOtpSchema,
  verifyOtpSchema,
  type ProfileInput,
  type RequestOtpInput,
  type VerifyOtpInput,
} from '@sellora/shared';
import type { Request, Response } from 'express';
import { SESSION_COOKIE, SESSION_DAYS, config } from '../config';
import { ZodPipe } from '../common/zod.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser, SessionGuard } from './auth.guard';
import { HumanCheck } from './human';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly human: HumanCheck,
    private readonly prisma: PrismaService,
  ) {}

  @Post('otp/request')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async requestOtp(@Body(new ZodPipe(requestOtpSchema)) body: RequestOtpInput, @Req() req: Request) {
    await this.human.require(body.human, req.ip);
    return this.auth.requestOtp(body.contact, body.language);
  }

  @Post('otp/verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async verifyOtp(
    @Body(new ZodPipe(verifyOtpSchema)) body: VerifyOtpInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { user, token, isNewUser } = await this.auth.verifyOtp(body.contact, body.code, req.headers['user-agent']);
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config().NODE_ENV === 'production',
      maxAge: SESSION_DAYS * 24 * 60 * 60_000,
      path: '/',
    });
    return { user: this.publicUser(user), isNewUser, shops: await this.shopsFor(user.id) };
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@CurrentUser() user: User) {
    return { user: this.publicUser(user), shops: await this.shopsFor(user.id) };
  }

  @Patch('me')
  @UseGuards(SessionGuard)
  async updateMe(@CurrentUser() user: User, @Body(new ZodPipe(profileSchema)) body: ProfileInput) {
    return this.publicUser(await this.prisma.user.update({ where: { id: user.id }, data: body }));
  }

  /** Adds a phone or an email to sign in with, after a code sent there. */
  @Post('contact/request')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async requestContact(@CurrentUser() user: User, @Body(new ZodPipe(requestOtpSchema)) body: RequestOtpInput, @Req() req: Request) {
    await this.human.require(body.human, req.ip);
    return this.auth.requestContact(user, body.contact);
  }

  @Post('contact/verify')
  @HttpCode(200)
  @UseGuards(SessionGuard)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async addContact(@CurrentUser() user: User, @Body(new ZodPipe(verifyOtpSchema)) body: VerifyOtpInput) {
    return this.publicUser(await this.auth.addContact(user, body.contact, body.code));
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.cookies?.[SESSION_COOKIE]);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  /** For a lost phone, or a shared computer. */
  @Post('logout-everywhere')
  @HttpCode(204)
  @UseGuards(SessionGuard)
  async logoutEverywhere(@CurrentUser() user: User, @Res({ passthrough: true }) res: Response) {
    await this.prisma.session.deleteMany({ where: { userId: user.id } });
    res.clearCookie(SESSION_COOKIE, { path: '/' });
  }

  private publicUser(user: User) {
    return { id: user.id, phone: user.phone, email: user.email, name: user.name, language: user.language, sellerType: user.sellerType };
  }

  private async shopsFor(userId: string) {
    const memberships = await this.prisma.shopMember.findMany({
      where: { userId },
      include: { shop: true },
      orderBy: { createdAt: 'asc' },
    });
    return memberships.map((m) => ({ id: m.shop.id, name: m.shop.name, subdomain: m.shop.subdomain, role: m.role }));
  }
}
