import { createParamDecorator, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';

/** Reads the id `IdentityGuard` set; 401 if absent. */
export const UserId = createParamDecorator((_data: unknown, ctx: ExecutionContext): string => {
  const { userId } = ctx.switchToHttp().getRequest<FastifyRequest>();
  if (!userId) throw new UnauthorizedException();
  return userId;
});
