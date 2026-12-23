import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@sellora/db';
import { scope } from './shop-scope';

const limit = (shopId: string) =>
  Prisma.sql`SELECT set_config('app.shop_id', ${shopId}, true), set_config('role', 'sellora_shop', true)`;

/**
 * The database client. During a request about one shop (see shop-scope.ts) every query runs in a
 * transaction as the sellora_shop role, so row-level security hides all other shops.
 * Outside such a request it behaves like the plain client.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    super();
    const base = this as PrismaClient;
    const limited = base.$extends({
      query: {
        async $allOperations({ args, query }) {
          const current = scope.getStore();
          if (!current?.shopId || current.inside) return query(args);
          const [, result] = await base.$transaction([base.$queryRaw(limit(current.shopId)), query(args)]);
          return result;
        },
      },
    });

    const transaction = (work: unknown, options?: object) => {
      const shopId = scope.getStore()?.shopId;
      const run = limited.$transaction.bind(limited) as (...a: unknown[]) => Promise<unknown>;
      if (!shopId || scope.getStore()?.inside) return run(work, options);
      return scope.run({ shopId, inside: true }, async () => {
        if (typeof work === 'function') {
          return run(async (tx: Prisma.TransactionClient) => {
            await tx.$queryRaw(limit(shopId));
            return (work as (tx: Prisma.TransactionClient) => Promise<unknown>)(tx);
          }, options);
        }
        const [, ...results] = (await run([limited.$queryRaw(limit(shopId)), ...(work as unknown[])], options)) as unknown[];
        return results;
      });
    };

    return new Proxy(this, {
      get(target, key) {
        if (key === '$transaction') return transaction;
        if (key === 'onModuleInit' || key === 'onModuleDestroy' || key === 'constructor') return Reflect.get(target, key, target);
        return Reflect.get(limited, key);
      },
    });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}

@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}
