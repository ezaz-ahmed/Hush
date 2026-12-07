import type { ExecutionContext } from '@nestjs/common';
import type { ThrottlerOptions } from '@nestjs/throttler';
import type { FastifyRequest } from 'fastify';
import { userIdSchema } from '../identity/identity.js';

const WINDOW_MS = 60_000;

const requestOf = (ctx: ExecutionContext) => ctx.switchToHttp().getRequest<FastifyRequest>();

/**
 * `ip` uses the library default tracker (req.ip). `user` is keyed by the identity guard's userId and skipped when
 * it is not a valid uuid, so junk never becomes a key. `setHeaders: false` keeps the library from
 * sending Retry-After-<name> and X-RateLimit-* headers.
 */
export function chatThrottlers(limits: { perIp: number; perUser: number }): ThrottlerOptions[] {
  return [
    { name: 'ip', limit: limits.perIp, ttl: WINDOW_MS, setHeaders: false },
    {
      name: 'user',
      limit: limits.perUser,
      ttl: WINDOW_MS,
      setHeaders: false,
      getTracker: (req) => String(req['userId']),
      skipIf: (ctx) => !userIdSchema.safeParse(requestOf(ctx).userId).success,
    },
  ];
}
