import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { USER_COOKIE, userIdSchema } from './identity.js';

/** Sets `request.userId` from the signed cookie only. Never rejects; handlers decide (fail closed). */
@Injectable()
export class IdentityGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const raw = req.cookies[USER_COOKIE];
    const unsigned = raw ? req.unsignCookie(raw) : undefined;
    const parsed = unsigned?.valid ? userIdSchema.safeParse(unsigned.value) : undefined;
    req.userId = parsed?.success ? parsed.data : undefined;
    return true;
  }
}
