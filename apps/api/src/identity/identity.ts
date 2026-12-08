import { z } from 'zod';

export const USER_COOKIE = 'hush_uid';
export const userIdSchema = z.uuid();

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by `IdentityGuard` from the signed cookie only; undefined when absent or invalid. */
    userId?: string;
  }
}

// shortcut: fixed 1-year lifetime, upgrade when #46 retention sets a shorter one.
export const USER_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  path: '/',
  maxAge: 60 * 60 * 24 * 365,
  signed: true,
} as const;
