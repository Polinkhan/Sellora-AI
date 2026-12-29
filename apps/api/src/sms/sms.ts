import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { maskPhone } from '@sellora/shared';
import { config } from '../config';
import { AlphaSmsProvider } from './alpha';

/** Every SMS gateway (local providers in production) implements this. */
export interface SmsProvider {
  send(to: string, text: string): Promise<void>;
}

export const SMS_PROVIDER = Symbol('SMS_PROVIDER');

/** Development provider: writes messages to the API log instead of sending them. */
@Injectable()
export class ConsoleSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS');
  readonly sent: { to: string; text: string }[] = [];

  async send(to: string, text: string): Promise<void> {
    this.sent.push({ to, text });
    this.logger.log(`To ${maskPhone(to)}: ${text}`);
  }
}

/** Whether messages really arrive. In production the log doesn't count. */
export function smsReady(): boolean {
  return config().NODE_ENV !== 'production' || config().SMS_PROVIDER !== 'console';
}

@Global()
@Module({
  providers: [ConsoleSmsProvider, AlphaSmsProvider, { provide: SMS_PROVIDER, inject: [ConsoleSmsProvider, AlphaSmsProvider], useFactory: (log: ConsoleSmsProvider, alpha: AlphaSmsProvider) => (config().SMS_PROVIDER === 'alpha' ? alpha : log) }],
  exports: [SMS_PROVIDER, ConsoleSmsProvider],
})
export class SmsModule {}
