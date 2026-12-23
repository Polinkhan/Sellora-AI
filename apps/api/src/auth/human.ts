import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { callOutside } from '../common/outside';
import { config } from '../config';

/** Cloudflare Turnstile in front of login codes, so programs can't run up our SMS bill. Off without a secret key. */
@Injectable()
export class HumanCheck {
  private readonly logger = new Logger('HumanCheck');

  async require(token: string, ip: string | undefined): Promise<void> {
    const secret = config().TURNSTILE_SECRET_KEY;
    if (!secret) return;
    const refused = () => new ForbiddenException({ error: 'not_human', message: "We couldn't check that you are a person. Reload the page and try again." });
    if (!token) throw refused();
    let answer: { success?: boolean };
    try {
      answer = await callOutside('Turnstile', 'https://challenges.cloudflare.com/turnstile/v0/siteverify', { form: { secret, response: token, ...(ip ? { remoteip: ip } : {}) }, timeoutMs: 5000 });
    } catch (e) {
      // Their trouble must not lock every seller out. The limits per phone and per address still hold.
      this.logger.error(`ALERT Turnstile did not answer: ${e}`);
      return;
    }
    if (!answer.success) throw refused();
  }
}
