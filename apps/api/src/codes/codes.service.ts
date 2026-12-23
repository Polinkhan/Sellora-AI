import { Global, HttpException, HttpStatus, Inject, Injectable, Logger, Module, ServiceUnavailableException } from '@nestjs/common';
import type { CodePurpose, Prisma } from '@sellora/db';
import { hmac, safeEqualHex, sixDigitCode } from '../common/crypto';
import { OutsideError } from '../common/outside';
import {
  LOGIN_CODES_PER_PHONE_DAY,
  ORDER_CODES_PER_PHONE_DAY,
  ORDER_CODES_PER_SHOP_DAY,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_WINDOW,
  OTP_TTL_MINUTES,
  OTP_WINDOW_MINUTES,
  config,
} from '../config';
import { PlansService } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { SMS_PROVIDER, type SmsProvider } from '../sms/sms';

const MINUTE = 60_000;
const ago = (ms: number) => new Date(Date.now() - ms);

type Target = { phone: string; purpose: CodePurpose; shopId?: string };

/** Sends and checks 6-digit SMS codes, for signing in and for confirming orders. */
@Injectable()
export class CodesService {
  private readonly logger = new Logger('Codes');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    private readonly plans: PlansService,
  ) {}

  private hash(phone: string, code: string): string {
    return hmac(config().OTP_SECRET, `${phone}:${code}`);
  }

  /** At most 3 codes per phone and purpose in 10 minutes, and a few more in a day. */
  async send({ phone, purpose, shopId }: Target, text: (code: string) => string): Promise<void> {
    const count = (since: Date) => this.prisma.otpCode.count({ where: { phone, purpose, createdAt: { gte: since } } });
    const tooMany =
      (await count(ago(OTP_WINDOW_MINUTES * MINUTE))) >= OTP_MAX_PER_WINDOW ||
      (await count(ago(24 * 60 * MINUTE))) >= (purpose === 'order' ? ORDER_CODES_PER_PHONE_DAY : LOGIN_CODES_PER_PHONE_DAY);
    if (tooMany) {
      throw new HttpException(
        { error: 'too_many_codes', message: 'Too many codes for this number. Wait a while and try again.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const code = sixDigitCode();
    await this.prisma.otpCode.create({
      data: {
        phone,
        purpose,
        shopId,
        codeHash: this.hash(phone, code),
        expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * MINUTE),
      },
    });
    try {
      await this.sms.send(phone, text(code));
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      this.logger.error(`ALERT SMS not sent: ${e.message}`);
      throw new ServiceUnavailableException({ error: 'sms_failed', message: "The code couldn't be sent. Try again in a minute." });
    }
    if (purpose === 'order' && shopId) await this.plans.useSms(shopId);
  }

  /** Returns the code's id when it is right. The caller uses it up with consume(). */
  async check({ phone, purpose, shopId }: Target, code: string): Promise<string | null> {
    const otp = await this.prisma.otpCode.findFirst({
      where: { phone, purpose, shopId, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) return null;
    // Counting the try before comparing means guesses sent at the same moment can't get past the limit.
    const counted = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, attempts: { lt: OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    return counted.count && safeEqualHex(otp.codeHash, this.hash(phone, code)) ? otp.id : null;
  }

  /** Uses the code up. False when another request got there first. */
  async consume(tx: Prisma.TransactionClient, id: string): Promise<boolean> {
    const { count } = await tx.otpCode.updateMany({ where: { id, consumedAt: null }, data: { consumedAt: new Date() } });
    return count === 1;
  }

  /**
   * Whether buyers can be asked for a code right now. Without a real SMS gateway in production,
   * past the shop's daily limit or with its SMS codes used up, orders go through unverified instead of getting stuck.
   */
  async canAskBuyers(shopId: string): Promise<boolean> {
    if (!smsReady()) return false;
    const today = await this.prisma.otpCode.count({ where: { shopId, createdAt: { gte: ago(24 * 60 * MINUTE) } } });
    return today < ORDER_CODES_PER_SHOP_DAY && (await this.plans.sms(shopId)).left > 0;
  }
}

export function smsReady(): boolean {
  return config().NODE_ENV !== 'production' || config().SMS_PROVIDER !== 'console';
}

@Global()
@Module({ providers: [CodesService], exports: [CodesService] })
export class CodesModule {}
