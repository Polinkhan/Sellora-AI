import { Global, HttpException, HttpStatus, Inject, Injectable, Logger, Module, ServiceUnavailableException } from '@nestjs/common';
import type { CodePurpose, Prisma } from '@sellora/db';
import type { Contact, Language } from '@sellora/shared';
import { hmac, safeEqualHex, sixDigitCode } from '../common/crypto';
import { OutsideError } from '../common/outside';
import {
  LOGIN_CODES_PER_DAY,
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
import { EMAIL_PROVIDER, emailReady, type EmailProvider } from '../email/email';
import { codeMail } from '../email/templates';
import { SMS_PROVIDER, smsReady, type SmsProvider } from '../sms/sms';
import { NoticesService } from './notices.service';

const MINUTE = 60_000;
const ago = (ms: number) => new Date(Date.now() - ms);

type Target = Contact & { purpose: CodePurpose; shopId?: string };
/** `text` is the SMS. Emails have their own words and look. */
type Words = { text: (code: string) => string; language?: Language };

/** The one column to look in. A filter with neither would match everyone's codes. */
function column({ phone, email }: Contact): { phone: string } | { email: string } {
  if (phone) return { phone };
  if (email) return { email };
  throw new Error('A code needs a phone or an email.');
}

/** Sends and checks 6-digit codes by SMS or email, for signing in and for confirming orders. */
@Injectable()
export class CodesService {
  private readonly logger = new Logger('Codes');

  constructor(
    private readonly prisma: PrismaService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    @Inject(EMAIL_PROVIDER) private readonly email: EmailProvider,
    private readonly plans: PlansService,
  ) {}

  private hash(to: Contact, code: string): string {
    return hmac(config().OTP_SECRET, `${to.phone ?? to.email}:${code}`);
  }

  /** At most 3 codes per phone or email and purpose in 10 minutes, and a few more in a day. */
  async send(target: Target, { text, language = 'en' }: Words): Promise<void> {
    const { purpose, shopId } = target;
    const to = column(target);
    // Orders ask canAskBuyers() first.
    if (target.phone ? !smsReady() : !emailReady()) {
      throw new ServiceUnavailableException({ error: 'method_off', message: target.phone ? "We can't send codes by SMS right now. Use your email." : "We can't send codes by email right now. Use your mobile number." });
    }
    const count = (since: Date) => this.prisma.otpCode.count({ where: { ...to, purpose, createdAt: { gte: since } } });
    const tooMany =
      (await count(ago(OTP_WINDOW_MINUTES * MINUTE))) >= OTP_MAX_PER_WINDOW ||
      (await count(ago(24 * 60 * MINUTE))) >= (purpose === 'order' ? ORDER_CODES_PER_PHONE_DAY : LOGIN_CODES_PER_DAY);
    if (tooMany) {
      throw new HttpException(
        { error: 'too_many_codes', message: target.phone ? 'Too many codes for this number. Wait a while and try again.' : 'Too many codes for this email. Wait a while and try again.' },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    const code = sixDigitCode();
    await this.prisma.otpCode.create({
      data: {
        ...to,
        purpose,
        shopId,
        codeHash: this.hash(target, code),
        expiresAt: new Date(Date.now() + OTP_TTL_MINUTES * MINUTE),
      },
    });
    try {
      if (target.phone) await this.sms.send(target.phone, text(code));
      else if (target.email) await this.email.send(target.email, codeMail(code, purpose === 'contact' ? 'contact' : 'login', language));
    } catch (e) {
      if (!(e instanceof OutsideError)) throw e;
      this.logger.error(`ALERT ${target.phone ? 'SMS' : 'Email'} not sent: ${e.message}`);
      throw new ServiceUnavailableException({ error: target.phone ? 'sms_failed' : 'email_failed', message: "The code couldn't be sent. Try again in a minute." });
    }
    if (purpose === 'order' && shopId) await this.plans.useSms(shopId);
  }

  /** Returns the code's id when it is right. The caller uses it up with consume(). */
  async check(target: Target, code: string): Promise<string | null> {
    const otp = await this.prisma.otpCode.findFirst({
      where: { ...column(target), purpose: target.purpose, shopId: target.shopId, consumedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) return null;
    // Counting the try before comparing means guesses sent at the same moment can't get past the limit.
    const counted = await this.prisma.otpCode.updateMany({
      where: { id: otp.id, attempts: { lt: OTP_MAX_ATTEMPTS } },
      data: { attempts: { increment: 1 } },
    });
    return counted.count && safeEqualHex(otp.codeHash, this.hash(target, code)) ? otp.id : null;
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

@Global()
@Module({ providers: [CodesService, NoticesService], exports: [CodesService, NoticesService] })
export class CodesModule {}
