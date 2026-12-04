import { HttpException, HttpStatus, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type { User } from '@sellora/db';
import {
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_WINDOW,
  OTP_TTL_MINUTES,
  OTP_WINDOW_MINUTES,
  SESSION_DAYS,
  config,
} from '../config';
import { hmac, randomToken, safeEqualHex, sha256, sixDigitCode } from '../common/crypto';
import { PrismaService } from '../prisma/prisma.service';
import { SMS_PROVIDER, type SmsProvider } from '../sms/sms';

const minutes = (n: number) => n * 60_000;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
  ) {}

  private codeHash(phone: string, code: string): string {
    return hmac(config().OTP_SECRET, `${phone}:${code}`);
  }

  /** Sends a 6-digit login code. At most 3 codes per phone per 10 minutes. */
  async requestOtp(phone: string): Promise<{ expiresInSeconds: number }> {
    const since = new Date(Date.now() - minutes(OTP_WINDOW_MINUTES));
    const recent = await this.prisma.otpCode.count({ where: { phone, createdAt: { gte: since } } });
    if (recent >= OTP_MAX_PER_WINDOW) {
      throw new HttpException(
        { error: 'too_many_codes', message: `Too many codes. Try again in ${OTP_WINDOW_MINUTES} minutes.` },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const code = sixDigitCode();
    await this.prisma.otpCode.create({
      data: { phone, codeHash: this.codeHash(phone, code), expiresAt: new Date(Date.now() + minutes(OTP_TTL_MINUTES)) },
    });
    await this.sms.send(phone, `Your Sellora AI code is ${code}. It expires in ${OTP_TTL_MINUTES} minutes.`);
    return { expiresInSeconds: OTP_TTL_MINUTES * 60 };
  }

  /** Checks the code, creates the user on first login, and starts a session. */
  async verifyOtp(
    phone: string,
    code: string,
    userAgent?: string,
  ): Promise<{ user: User; token: string; isNewUser: boolean }> {
    const otp = await this.prisma.otpCode.findFirst({
      where: { phone, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    const wrong = () => new UnauthorizedException({ error: 'invalid_code', message: 'That code is wrong or has expired.' });
    if (!otp || otp.attempts >= OTP_MAX_ATTEMPTS) throw wrong();

    if (!safeEqualHex(otp.codeHash, this.codeHash(phone, code))) {
      await this.prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw wrong();
    }

    const token = randomToken();
    return this.prisma.$transaction(async (tx) => {
      await tx.otpCode.update({ where: { id: otp.id }, data: { consumedAt: new Date() } });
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
