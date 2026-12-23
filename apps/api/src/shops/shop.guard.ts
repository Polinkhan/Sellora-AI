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
type ShopRequest = AuthedRequest & { shopId?: string };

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
      req.user && (await this.prisma.shopMember.findUnique({ where: { shopId_userId: { shopId, userId: req.user.id } } }));
    if (!member) throw new NotFoundException({ error: 'shop_not_found', message: 'Shop not found.' });

    const roles = this.reflector.getAllAndOverride<MemberRole[] | undefined>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (roles && !roles.includes(member.role)) {
      throw new ForbiddenException({ error: 'not_allowed', message: "Your role in this shop doesn't allow this." });
    }
    req.shopId = member.shopId;
    limitToShop(member.shopId);
    return true;
  }
}

/** Signed in and a member of the shop in the URL. */
export const ShopMemberOnly = () => applyDecorators(UseGuards(SessionGuard, ShopGuard));

/** Limits a route to some roles. Without it, every member may use the route. */
export const Roles = (...roles: MemberRole[]) => SetMetadata(ROLES, roles);

/** The shop id that ShopGuard checked. */
export const ShopId = createParamDecorator(
  (_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<ShopRequest>().shopId!,
);
