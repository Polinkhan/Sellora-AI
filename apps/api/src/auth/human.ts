import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { callOutside } from '../common/outside';
import { config } from '../config';

/** Our Turnstile keys only work on our own addresses, so a shop with its own domain goes without. */
export const checksBuyers = (shop: { host: string | null }) => !!config().TURNSTILE_SECRET_KEY && !shop.host;

/** Cloudflare Turnstile in front of login codes, so programs can't run up our SMS bill, and on the order form. Off without a secret key. */
@Injectable()
export class HumanCheck {
  private readonly logger = new Logger('HumanCheck');

  async require(token: string, ip: string | undefined): Promise<void> {
    if (!(await this.passes(token, ip))) throw new ForbiddenException({ error: 'not_human', message: "We couldn't check that you are a person. Reload the page and try again." });
  }

  async passes(token: string, ip: string | undefined): Promise<boolean> {
    const secret = config().TURNSTILE_SECRET_KEY;
    if (!secret) return true;
    if (!token) return false;
    let answer: { success?: boolean };
    try {
      answer = await callOutside('Turnstile', 'https://challenges.cloudflare.com/turnstile/v0/siteverify', { form: { secret, response: token, ...(ip ? { remoteip: ip } : {}) }, timeoutMs: 5000 });
    } catch (e) {
      // Their trouble must not lock everyone out. The limits per phone and per address still hold.
      this.logger.error(`ALERT Turnstile did not answer: ${e}`);
      return true;
    }
    return !!answer.success;
  }
}
