import { Injectable } from '@nestjs/common';
import { callOutside, OutsideError } from '../common/outside';
import { config } from '../config';
import type { SmsProvider } from './sms';

/** Alpha SMS (sms.net.bd). They answer 200 for refusals too: `error` is 0 only when the message was taken. */
@Injectable()
export class AlphaSmsProvider implements SmsProvider {
  async send(to: string, text: string): Promise<void> {
    const { SMS_API_KEY: api_key, SMS_SENDER_ID: sender_id } = config();
    const answer = await callOutside<{ error?: number | string; msg?: string }>('The SMS company', 'https://api.sms.net.bd/sendsms', {
      form: { api_key, to: `88${to}`, msg: text, ...(sender_id ? { sender_id } : {}) },
      timeoutMs: 15_000,
    });
    if (Number(answer.error) !== 0) throw new OutsideError('refused', answer.msg ?? 'The SMS company refused the message.', answer);
  }
}
