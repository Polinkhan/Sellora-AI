import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { User } from '@sellora/db';
import { CodesService } from '../codes/codes.service';
import { randomToken, sha256 } from '../common/crypto';
import { OTP_TTL_MINUTES, SESSION_DAYS } from '../config';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: CodesService,
  ) {}

  /** Sends a 6-digit login code. */
  async requestOtp(phone: string): Promise<{ expiresInSeconds: number }> {
    await this.codes.send(
      { phone, purpose: 'login' },
      (code) => `Your Sellora AI code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`,
    );
    return { expiresInSeconds: OTP_TTL_MINUTES * 60 };
  }

  /** Checks the code, creates the user on first login, and starts a session. */
  async verifyOtp(
    phone: string,
    code: string,
    userAgent?: string,
  ): Promise<{ user: User; token: string; isNewUser: boolean }> {
    const wrong = () => new UnauthorizedException({ error: 'invalid_code', message: 'That code is wrong or has expired.' });
    const codeId = await this.codes.check({ phone, purpose: 'login' }, code);
    if (!codeId) throw wrong();

    const token = randomToken();
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.codes.consume(tx, codeId))) throw wrong();
      const existing = await tx.user.findUnique({ where: { phone } });
      const user = existing ?? (await tx.user.create({ data: { phone } }));
      await tx.session.create({
        data: {
          userId: user.id,
          tokenHash: sha256(token),
          userAgent: userAgent?.slice(0, 255),
          expiresAt: new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60_000),
        },
      });
      return { user, token, isNewUser: !existing };
    });
  }

  async userForToken(token: string | undefined): Promise<User | null> {
    if (!token) return null;
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    if (!session || session.expiresAt < new Date()) return null;
    return session.user;
  }

  async logout(token: string | undefined): Promise<void> {
    if (!token) return;
    await this.prisma.session.deleteMany({ where: { tokenHash: sha256(token) } });
  }
}
