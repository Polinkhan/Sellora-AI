import { BadRequestException, CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import type { Admin } from '@sellora/db';
import type { Request } from 'express';
import { randomToken, sha256 } from '../common/crypto';
import { hashPassword, isPassword } from '../common/password';
import { ADMIN_COOKIE, ADMIN_SESSION_DAYS } from '../config';
import { PrismaService } from '../prisma/prisma.service';

type AdminRequest = Request & { admin?: Admin };
const inUse = (token: unknown): token is string => typeof token === 'string' && token !== '';

/**
 * The Sellora AI team. Kept apart from sellers, with their own table and sessions: signing in as a seller,
 * also with the same email, never opens the admin.
 */
@Injectable()
export class AdminAuthService {
  constructor(private readonly prisma: PrismaService) {}

  async login(email: string, password: string): Promise<string> {
    const admin = await this.prisma.admin.findUnique({ where: { email } });
    if (!(await isPassword(password, admin?.password)) || !admin) throw new UnauthorizedException({ error: 'wrong_password', message: 'Wrong email or password.' });
    const token = randomToken();
    await this.prisma.adminSession.create({ data: { adminId: admin.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ADMIN_SESSION_DAYS * 24 * 60 * 60_000) } });
    return token;
  }

  /** Signs out everywhere else, in case someone knew the old one. */
  async changePassword(admin: Admin, token: unknown, current: string, next: string): Promise<void> {
    if (!(await isPassword(current, admin.password))) throw new BadRequestException({ error: 'wrong_password', message: 'Your current password is not right.' });
    const password = await hashPassword(next);
    await this.prisma.$transaction([
      this.prisma.admin.update({ where: { id: admin.id }, data: { password } }),
      this.prisma.adminSession.deleteMany({ where: { adminId: admin.id, ...(inUse(token) ? { tokenHash: { not: sha256(token) } } : {}) } }),
      this.prisma.auditLog.create({ data: { actorId: admin.id, action: 'admin.password_changed', entity: 'admin', entityId: admin.id } }),
    ]);
  }

  async adminForToken(token: unknown): Promise<Admin | null> {
    if (!inUse(token)) return null;
    const session = await this.prisma.adminSession.findUnique({ where: { tokenHash: sha256(token) }, include: { admin: true } });
    return session && session.expiresAt > new Date() ? session.admin : null;
  }

  async logout(token: unknown): Promise<void> {
    if (inUse(token)) await this.prisma.adminSession.deleteMany({ where: { tokenHash: sha256(token) } });
  }
}

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AdminAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AdminRequest>();
    const admin = await this.auth.adminForToken(req.cookies?.[ADMIN_COOKIE]);
    if (!admin) throw new UnauthorizedException({ error: 'signed_out', message: 'Please sign in.' });
    req.admin = admin;
    return true;
  }
}

export const CurrentAdmin = createParamDecorator((_: unknown, ctx: ExecutionContext): Admin => ctx.switchToHttp().getRequest<AdminRequest>().admin as Admin);
