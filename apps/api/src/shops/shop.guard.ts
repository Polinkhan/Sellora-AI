import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
  UseGuards,
  applyDecorators,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { MemberRole } from '@sellora/db';
import { SessionGuard, type AuthedRequest } from '../auth/auth.guard';
import { limitToShop } from '../prisma/shop-scope';
import { PrismaService } from '../prisma/prisma.service';

const ROLES = 'shop_roles';
const PAUSED_OK = 'works_when_paused';
type ShopRequest = AuthedRequest & { shopId?: string; role?: MemberRole };

/**
 * For routes under shops/:shopId. Runs after SessionGuard and lets only members through.
 * Someone else's shop answers 404, the same as a shop that doesn't exist.
 */
@Injectable()
export class ShopGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<ShopRequest>();
    const shopId = String(req.params.shopId ?? '');
    const member =
      req.user &&
      (await this.prisma.shopMember.findUnique({
        where: { shopId_userId: { shopId, userId: req.user.id } },
        include: { shop: { select: { status: true, deleteAt: true, subscription: { select: { status: true } } } } },
      }));
    if (!member) throw new NotFoundException({ error: 'shop_not_found', message: 'Shop not found.' });

    const roles = this.reflector.getAllAndOverride<MemberRole[] | undefined>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles && !roles.includes(member.role)) {
      throw new ForbiddenException({ error: 'not_allowed', message: "Your role in this shop doesn't allow this." });
    }
    // Everything stays readable, so sellers can still finish calls and download their data.
    const reads = req.method === 'GET' || req.method === 'HEAD';
    if (!reads && !this.reflector.getAllAndOverride<boolean | undefined>(PAUSED_OK, [context.getHandler(), context.getClass()])) {
      if (member.shop.status !== 'active') throw new ForbiddenException({ error: 'suspended', message: 'Sellora AI closed this shop. Contact us to sort it out.' });
      if (member.shop.deleteAt) throw new ForbiddenException({ error: 'closed', message: 'This shop is closed. Open it again in Settings to change anything.' });
      if (member.shop.subscription?.status === 'expired') throw new ForbiddenException({ error: 'paused', message: 'Your plan has ended, so nothing can be changed. Pay to carry on.' });
    }
    req.shopId = member.shopId;
    req.role = member.role;
    limitToShop(member.shopId);
    return true;
  }
}

/** Signed in and a member of the shop in the URL. */
export const ShopMemberOnly = () => applyDecorators(UseGuards(SessionGuard, ShopGuard));

/** Limits a route to some roles. Without it, every member may use the route. */
export const Roles = (...roles: MemberRole[]) => SetMetadata(ROLES, roles);

/** Changes allowed even when the plan has ended or the shop was closed. */
export const WorksWhenPaused = () => SetMetadata(PAUSED_OK, true);

/** The shop id that ShopGuard checked. */
export const ShopId = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<ShopRequest>().shopId!,
);

/** What the signed-in person is in this shop. */
export const Role = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<ShopRequest>().role!,
);
