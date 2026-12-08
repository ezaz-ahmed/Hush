import { sign } from '@fastify/cookie';
import { USER_COOKIE } from '../identity.js';

/** Test helper: a `Cookie` header value for `userId`, signed like the real plugin does. */
export const signedUserCookie = (userId: string, secret: string): string =>
  `${USER_COOKIE}=${encodeURIComponent(sign(userId, secret))}`;
