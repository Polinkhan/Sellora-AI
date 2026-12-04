import { Global, Injectable, Logger, Module } from '@nestjs/common';
import { maskPhone } from '@sellora/shared';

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

@Global()
@Module({
  providers: [ConsoleSmsProvider, { provide: SMS_PROVIDER, useExisting: ConsoleSmsProvider }],
  exports: [SMS_PROVIDER, ConsoleSmsProvider],
})
export class SmsModule {}
