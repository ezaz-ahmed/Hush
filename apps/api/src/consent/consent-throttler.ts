import type { ThrottlerOptions } from '@nestjs/throttler';

/** IP-only, 60 s window; `setHeaders: false` as for chat (Retry-After comes from the shared guard). */
export const consentThrottlers = (perIp: number): ThrottlerOptions[] => [
  { name: 'ip', limit: perIp, ttl: 60_000, setHeaders: false },
];
