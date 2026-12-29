import { join } from 'node:path';
import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { maskEmail } from '@sellora/shared';
import { createTransport, type Transporter } from 'nodemailer';
import { OutsideError } from '../common/outside';
import { config } from '../config';
import { LOGO_CID, type Mail } from './templates';

const LOGO = { filename: 'sellora.png', path: join(__dirname, '..', '..', 'assets', 'email', 'mark.png'), cid: LOGO_CID, contentDisposition: 'inline' as const };

export interface EmailProvider {
  send(to: string, mail: Mail): Promise<void>;
}

export const EMAIL_PROVIDER = Symbol('EMAIL_PROVIDER');

/** Development provider: writes emails to the API log instead of sending them. */
@Injectable()
export class ConsoleEmailProvider implements EmailProvider {
  private readonly logger = new Logger('Email');
  readonly sent: ({ to: string } & Mail)[] = [];

  async send(to: string, mail: Mail): Promise<void> {
    this.sent.push({ to, ...mail });
    this.logger.log(`To ${maskEmail(to)}: ${mail.text}`);
  }
}

/** Zoho Mail, through its SMTP server. */
@Injectable()
export class ZohoEmailProvider implements EmailProvider {
  private transport?: Transporter;

  async send(to: string, mail: Mail): Promise<void> {
    const { ZOHO_MAIL_HOST: host, ZOHO_MAIL_PORT: port, ZOHO_MAIL_USER: user, ZOHO_MAIL_PASSWORD: pass, EMAIL_FROM } = config();
    // Port 465 is encrypted from the start. On 587 we insist on switching to encryption before signing in.
    this.transport ??= createTransport({ host, port, secure: port === 465, requireTLS: port !== 465, auth: { user, pass }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 });
    try {
      await this.transport.sendMail({ from: EMAIL_FROM || { name: 'Sellora AI', address: user }, to, ...mail, attachments: [LOGO] });
    } catch (e) {
      throw new OutsideError('unsure', `Zoho Mail didn't take the message: ${e instanceof Error ? e.message : e}`);
    }
  }
}

/** Whether emails really arrive. In production the log doesn't count. */
export function emailReady(): boolean {
  return config().NODE_ENV !== 'production' || config().EMAIL_PROVIDER !== 'console';
}

@Global()
@Module({
  providers: [ConsoleEmailProvider, ZohoEmailProvider, { provide: EMAIL_PROVIDER, inject: [ConsoleEmailProvider, ZohoEmailProvider], useFactory: (log: ConsoleEmailProvider, zoho: ZohoEmailProvider) => (config().EMAIL_PROVIDER === 'zoho' ? zoho : log) }],
  exports: [EMAIL_PROVIDER, ConsoleEmailProvider],
})
export class EmailModule {}
