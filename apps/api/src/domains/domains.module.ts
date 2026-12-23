import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, HttpCode, Injectable, Logger, Module, NotFoundException, Param, Post, Put, Query } from '@nestjs/common';
import type { Domain, User } from '@sellora/db';
import { boughtName, domainSchema, type DomainInput } from '@sellora/shared';
import { CurrentUser } from '../auth/auth.guard';
import { AuthModule } from '../auth/auth.module';
import { isOpen } from '../common/open';
import { ZodPipe } from '../common/zod.pipe';
import { config } from '../config';
import { JobsService } from '../jobs/jobs.service';
import { PlansService, planError } from '../plans/plans.service';
import { PrismaService } from '../prisma/prisma.service';
import { outsideShop } from '../prisma/shop-scope';
import { Roles, ShopId, ShopMemberOnly } from '../shops/shop.guard';
import { CloudflareDomains, DnsDomains, DomainProvider, MockDomains } from './domain-provider';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
/** A record can vanish for a moment while a seller edits it. Three days in a row is not a moment. */
const MISSES = 3;

const rootHost = () => config().STOREFRONT_ROOT_DOMAIN.split(':')[0]!.toLowerCase();

/** Sellers' own domains. The DNS record must name the shop's own subdomain, which proves who owns the domain. */
@Injectable()
export class DomainsService {
  private readonly logger = new Logger('Domains');

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: DomainProvider,
    private readonly plans: PlansService,
    jobs: JobsService,
  ) {
    jobs.every('domains.sweep', 5 * MINUTE, () => this.sweep());
  }

  async view(shopId: string) {
    const [shop, domain, { customDomain }] = await Promise.all([
      this.prisma.shop.findUniqueOrThrow({ where: { id: shopId } }),
      this.prisma.domain.findUnique({ where: { shopId } }),
      this.plans.features(shopId),
    ]);
    return {
      ready: config().DOMAINS_PROVIDER !== 'off',
      included: customDomain,
      domain: domain && {
        host: domain.host,
        status: domain.status,
        losing: domain.status === 'active' && domain.misses > 0,
        bought: boughtName(domain.host),
        /** What to fill in at the company where the domain was bought. */
        record: { type: 'CNAME', name: domain.host.slice(0, -(boughtName(domain.host).length + 1)), value: this.target(shop.subdomain) },
      },
    };
  }

  private target = (subdomain: string) => `${subdomain}.${rootHost()}`;

  async set(shopId: string, user: User, { host }: DomainInput) {
    if (config().DOMAINS_PROVIDER === 'off') throw new ForbiddenException({ error: 'domains_off', message: 'Own domains open soon.' });
    if (!(await this.plans.features(shopId)).customDomain) throw planError('Your own domain is part of the Growth and Pro plans.');
    if (host === rootHost() || host.endsWith(`.${rootHost()}`)) throw new BadRequestException({ error: 'ours', message: 'This address belongs to Sellora AI. Use a domain you bought.' });
    const old = await this.prisma.domain.findUnique({ where: { shopId } });
    if (old?.host === host) return this.check(shopId);
    if (old) await this.drop(old);
    await this.prisma.$transaction([
      this.prisma.domain.create({ data: { shopId, host } }),
      this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'domain.added', entity: 'domain', entityId: host } }),
    ]);
    return this.check(shopId);
  }

  async remove(shopId: string, user: User) {
    const domain = await this.prisma.domain.findUnique({ where: { shopId } });
    if (domain) {
      await this.drop(domain);
      await this.prisma.auditLog.create({ data: { shopId, actorId: user.id, action: 'domain.removed', entity: 'domain', entityId: domain.host } });
    }
    return this.view(shopId);
  }

  /** Before a shop is deleted. */
  async forget(shopId: string) {
    const domain = await this.prisma.domain.findUnique({ where: { shopId } });
    if (domain) await this.drop(domain);
  }

  private async drop(domain: Domain) {
    await this.prisma.$transaction([this.prisma.shop.updateMany({ where: { id: domain.shopId, host: domain.host }, data: { host: null } }), this.prisma.domain.deleteMany({ where: { id: domain.id } })]);
    if (domain.providerId) await this.provider.remove(domain.providerId).catch((e) => this.logger.error(`Could not remove ${domain.host}: ${e}`));
  }

  /** The seller's "check now". */
  async check(shopId: string) {
    const domain = await this.prisma.domain.findUnique({ where: { shopId }, include: { shop: true } });
    if (!domain) throw new NotFoundException({ error: 'domain_not_found', message: 'Add a domain first.' });
    await outsideShop(() => this.look(domain));
    return this.view(shopId);
  }

  /** Moves a domain one step along: record found, certificate made, open. Or back, when the record is gone. */
  private async look(domain: Domain & { shop: { subdomain: string } }): Promise<void> {
    const { id, shopId, host } = domain;
    let names: string[];
    try {
      names = await this.provider.lookup(host);
    } catch (e) {
      // No clear answer is no reason to close a shop's address.
      this.logger.warn(`DNS for ${host}: ${e}`);
      await this.prisma.domain.updateMany({ where: { id }, data: { checkedAt: new Date() } });
      return;
    }
    const right = names.some((n) => n === '*' || n === this.target(domain.shop.subdomain).toLowerCase());
    if (!right) {
      const misses = domain.misses + 1;
      // Pressing "check now" three times must not count as three days.
      const counts = domain.status === 'active' && domain.checkedAt.getTime() < Date.now() - 12 * HOUR;
      if (domain.status === 'active' && !(counts && misses >= MISSES)) {
        await this.prisma.domain.updateMany({ where: { id }, data: counts ? { checkedAt: new Date(), misses } : {} });
        return;
      }
      await this.prisma.$transaction([
        this.prisma.domain.updateMany({ where: { id }, data: { status: 'waiting', misses: 0, checkedAt: new Date() } }),
        this.prisma.shop.updateMany({ where: { id: shopId, host }, data: { host: null } }),
      ]);
      return;
    }
    if (domain.status === 'active') {
      await this.prisma.domain.updateMany({ where: { id }, data: { misses: 0, checkedAt: new Date() } });
      return;
    }
    const { ready, providerId } = await this.provider.secure(host, domain.providerId);
    if (!ready) {
      await this.prisma.domain.updateMany({ where: { id }, data: { status: 'securing', providerId, checkedAt: new Date() } });
      return;
    }
    await this.prisma.$transaction(async (tx) => {
      // The record can only name one shop. If another shop had this domain, it no longer does.
      await tx.domain.updateMany({ where: { host, status: 'active', NOT: { id } }, data: { status: 'waiting', providerId: null } });
      await tx.shop.updateMany({ where: { host, NOT: { id: shopId } }, data: { host: null } });
      const { count } = await tx.domain.updateMany({ where: { id }, data: { status: 'active', providerId, misses: 0, checkedAt: new Date() } });
      if (count) await tx.shop.update({ where: { id: shopId }, data: { host } });
    });
  }

  async sweep() {
    if (config().DOMAINS_PROVIDER === 'off') return;
    const ago = (ms: number) => ({ lt: new Date(Date.now() - ms) });
    const due = await this.prisma.domain.findMany({
      where: {
        OR: [
          { status: { not: 'active' }, checkedAt: ago(4 * MINUTE), createdAt: { gt: new Date(Date.now() - 3 * 24 * HOUR) } },
          { status: { not: 'active' }, checkedAt: ago(6 * HOUR) },
          { status: 'active', checkedAt: ago(24 * HOUR) },
        ],
      },
      include: { shop: { select: { subdomain: true } } },
      orderBy: { checkedAt: 'asc' },
      take: 200,
    });
    for (const domain of due) await this.look(domain).catch((e) => this.logger.error(`${domain.host}: ${e}`));
  }

  /** Which shop a host belongs to. On a plan without own domains, buyers are sent to the subdomain. */
  async find(host: string) {
    const shop = await this.prisma.shop.findUnique({ where: { host: host.toLowerCase() }, include: { subscription: { select: { status: true } } } });
    if (!shop) throw new NotFoundException({ error: 'shop_not_found' });
    // A closed shop keeps its address, so its visitors see that it's closed.
    return { subdomain: shop.subdomain, redirect: isOpen(shop) && !(await this.plans.features(shop.id)).customDomain };
  }

  /** For the proxy's question "may I make a certificate for this?". Waiting domains count once their record is right. */
  async known(host: string) {
    if (await this.prisma.shop.count({ where: { host: host.toLowerCase() } })) return;
    throw new NotFoundException({ error: 'unknown_domain' });
  }
}

@Controller('shops/:shopId/domain')
@ShopMemberOnly()
@Roles('owner')
export class DomainsController {
  constructor(private readonly domains: DomainsService) {}

  @Get()
  view(@ShopId() shopId: string) {
    return this.domains.view(shopId);
  }

  @Put()
  set(@ShopId() shopId: string, @CurrentUser() user: User, @Body(new ZodPipe(domainSchema)) body: DomainInput) {
    return this.domains.set(shopId, user, body);
  }

  @Post('check')
  @HttpCode(200)
  check(@ShopId() shopId: string) {
    return this.domains.check(shopId);
  }

  @Delete()
  remove(@ShopId() shopId: string, @CurrentUser() user: User) {
    return this.domains.remove(shopId, user);
  }
}

@Controller('public/domains')
export class PublicDomainsController {
  constructor(private readonly domains: DomainsService) {}

  /** Caddy's on_demand_tls "ask" address: 200 = yes. */
  @Get('check')
  async check(@Query('domain') domain: unknown) {
    await this.domains.known(String(domain ?? ''));
    return 'ok';
  }

  @Get(':host')
  find(@Param('host') host: string) {
    return this.domains.find(host);
  }
}

const PROVIDERS = { mock: MockDomains, dns: DnsDomains, cloudflare: CloudflareDomains, off: MockDomains };

@Module({
  imports: [AuthModule],
  controllers: [DomainsController, PublicDomainsController],
  providers: [DomainsService, { provide: DomainProvider, useFactory: () => new PROVIDERS[config().DOMAINS_PROVIDER]() }],
  exports: [DomainsService, DomainProvider],
})
export class DomainsModule {}
