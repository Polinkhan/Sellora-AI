import { Inject, Injectable } from '@nestjs/common';
import type { User } from '@sellora/db';
import { EMAIL_PROVIDER, emailReady, type EmailProvider } from '../email/email';
import { noticeMail, type NoticeMail } from '../email/templates';
import { SMS_PROVIDER, smsReady, type SmsProvider } from '../sms/sms';

/** The same news twice: short for an SMS, and with a title and a button for an email. */
export type Notice = { sms: string; mail: NoticeMail };
type Reach = Pick<User, 'phone' | 'email'>;

/** Short messages from us to a seller: by SMS when we have a number and SMS works, otherwise by email. */
@Injectable()
export class NoticesService {
  constructor(
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    @Inject(EMAIL_PROVIDER) private readonly email: EmailProvider,
  ) {}

  canReach({ phone, email }: Reach): boolean {
    return !!(phone && smsReady()) || !!(email && emailReady());
  }

  async send({ phone, email }: Reach, { sms, mail }: Notice): Promise<void> {
    if (phone && smsReady()) await this.sms.send(phone, sms);
    else if (email && emailReady()) await this.email.send(email, noticeMail(mail));
    else throw new Error('No working way to reach this person.');
  }
}
