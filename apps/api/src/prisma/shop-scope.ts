import { AsyncLocalStorage } from 'node:async_hooks';
import type { NextFunction, Request, Response } from 'express';

type Scope = { shopId?: string; /** A transaction is open and already limited. */ inside?: boolean };
export const scope = new AsyncLocalStorage<Scope>();

/** Gives every request its own scope. It stays open until ShopGuard has checked the member. */
export function shopScope(_req: Request, _res: Response, next: NextFunction) {
  scope.run({}, next);
}

/** From here on, this request's queries see one shop's rows only. */
export function limitToShop(shopId: string) {
  const current = scope.getStore();
  if (current) current.shopId = shopId;
}

/** Work that reaches past the shop during a shop request, such as saving a user. Use sparingly. */
export function outsideShop<T>(run: () => Promise<T>): Promise<T> {
  // Awaited in here, because a Prisma query only starts once something waits for it.
  return scope.run({}, async () => await run());
}
