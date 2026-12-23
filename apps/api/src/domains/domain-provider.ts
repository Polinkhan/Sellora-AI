import { Injectable } from '@nestjs/common';
import { Resolver } from 'node:dns/promises';
import { OutsideError, callOutside } from '../common/outside';
import { config } from '../config';

/** Looks up DNS records and gets certificates for sellers' own domains. */
export abstract class DomainProvider {
  /** What the host's CNAME record names. [] = no such record. Throws when DNS gives no clear answer. */
  abstract lookup(host: string): Promise<string[]>;
  /** Asks for a certificate, or how far it is. */
  abstract secure(host: string, providerId: string | null): Promise<{ ready: boolean; providerId: string | null }>;
  abstract remove(providerId: string): Promise<void>;
}

/** The proxy in front of the storefront makes certificates by itself, for hosts we say are ours. */
@Injectable()
export class DnsDomains extends DomainProvider {
  private readonly dns = new Resolver({ timeout: 4000, tries: 2 });

  async lookup(host: string) {
    try {
      return (await this.dns.resolveCname(host)).map((name) => name.toLowerCase().replace(/\.$/, ''));
    } catch (e) {
      const { code } = e as NodeJS.ErrnoException;
      if (code === 'ENOTFOUND' || code === 'ENODATA') return [];
      throw e;
    }
  }
  async secure(_host: string, _providerId: string | null): Promise<{ ready: boolean; providerId: string | null }> {
    return { ready: true, providerId: null };
  }
  async remove(_providerId: string): Promise<void> {}
}

type CustomHostname = { id: string; status: string; ssl?: { status?: string } };

/** https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/ */
@Injectable()
export class CloudflareDomains extends DnsDomains {
  private readonly url = `https://api.cloudflare.com/client/v4/zones/${config().CLOUDFLARE_ZONE_ID}/custom_hostnames`;

  private call<T>(path: string, method: 'GET' | 'POST' | 'DELETE', json?: object) {
    return callOutside<{ result: T }>('Cloudflare', `${this.url}${path}`, { method, headers: { authorization: `Bearer ${config().CLOUDFLARE_API_TOKEN}` }, json });
  }

  override async secure(host: string, providerId: string | null) {
    let found: CustomHostname | undefined;
    if (providerId) {
      found = await this.call<CustomHostname>(`/${providerId}`, 'GET').then(
        (r) => r.result,
        (e) => {
          if (e instanceof OutsideError && e.status === 404) return undefined;
          throw e;
        },
      );
    }
    // Asked before, but the answer got lost.
    found ??= (await this.call<CustomHostname[]>(`?hostname=${encodeURIComponent(host)}`, 'GET')).result[0];
    found ??= (await this.call<CustomHostname>('', 'POST', { hostname: host, ssl: { method: 'http', type: 'dv' } })).result;
    return { ready: found.status === 'active' && found.ssl?.status === 'active', providerId: found.id };
  }

  override async remove(providerId: string) {
    await this.call(`/${providerId}`, 'DELETE').catch((e) => {
      if (!(e instanceof OutsideError && e.status === 404)) throw e;
    });
  }
}

/** Every record looks right, except the ones a test sets. */
@Injectable()
export class MockDomains extends DomainProvider {
  readonly records = new Map<string, string[] | Error>();
  readonly removed: string[] = [];
  everyRecordRight = true;
  ready = true;
  async lookup(host: string) {
    const record = this.records.get(host) ?? (this.everyRecordRight ? ['*'] : []);
    if (record instanceof Error) throw record;
    return record;
  }
  async secure(host: string) {
    return { ready: this.ready, providerId: `mock-${host}` };
  }
  async remove(providerId: string) {
    this.removed.push(providerId);
  }
}
