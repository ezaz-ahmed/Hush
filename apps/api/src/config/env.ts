import { isIP } from 'node:net';
import { parseEnv } from '@hush/shared';
import { z } from 'zod';

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/, hostname: z.regexes.hostname });

// Comma-separated IPs/CIDRs. No `true`, `*` or hop counts: Fastify 5.12 ignores a number, and wide ranges would trust everyone.
const isTrustedProxyList = (value: string): boolean =>
  value.split(',').every((entry) => {
    const [addr = '', prefix, ...rest] = entry.trim().split('/');
    const family = isIP(addr);
    if (family === 0 || rest.length > 0) return false;
    if (addr.includes('%')) return false; // zone ids make new URL() throw
    // IPv4-mapped entries are never needed (proxy-addr matches a mapped peer against plain IPv4) and ::ffff:0.0.0.0/96 would match all of IPv4.
    if (family === 6 && new URL(`http://[${addr}]`).hostname.startsWith('[::ffff:')) return false;
    if (prefix === undefined) return true;
    // Minimum prefix stops split ranges such as 0.0.0.0/1,128.0.0.0/1 from trusting everyone.
    return (
      /^\d+$/.test(prefix) &&
      +prefix >= (family === 4 ? 8 : 16) &&
      +prefix <= (family === 4 ? 32 : 128)
    );
  });

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(5555),
  DATABASE_URL: postgresUrl,
  // Optional: read only by drizzle-kit (drizzle.config.ts), never by the API.
  DATABASE_URL_UNPOOLED: postgresUrl.optional(),
  // Optional in the schema (ingest and tests run without it) but the API will not start without it: chat is mounted and its provider factory throws.
  VOYAGE_API_KEY: z.string().min(1).optional(),
  // Optional in the schema, but the API will not start without it: chat is mounted and its provider factory throws.
  ANTHROPIC_API_KEY: z.string().min(1).optional(),
  ANTHROPIC_MODEL: z.string().min(1).default('claude-haiku-5-5'),
  // Requests per minute on POST /chat, per user id and per client IP.
  CHAT_RATE_LIMIT_PER_USER: z.coerce.number().int().min(1).default(10),
  CHAT_RATE_LIMIT_PER_IP: z.coerce.number().int().min(1).default(30),
  // Requests per minute on POST /consent, per client IP.
  CONSENT_RATE_LIMIT_PER_IP: z.coerce.number().int().min(1).default(10),
  // Signs the consent cookie (HMAC). Required: the consent routes cannot work without it.
  COOKIE_SECRET: z
    .string()
    .min(32)
    .refine((v) => !v.startsWith('replace-with'), 'COOKIE_SECRET is still the placeholder'),
  // Proxies whose x-forwarded-for Fastify trusts, so req.ip is the real client. Unset: trust none.
  TRUST_PROXY: z.string().refine(isTrustedProxyList).optional(),
});

export type Env = z.infer<typeof envSchema>;

// `KEY=` in .env yields '': drop it for the DB vars, VOYAGE_API_KEY, the ANTHROPIC_* vars and the CHAT_RATE_LIMIT_* and CONSENT_RATE_LIMIT_* vars and TRUST_PROXY so it reads as unset (key absent; ANTHROPIC_MODEL and the rate limits fall back to their defaults).
const blankIsUnset = ([key, value]: [string, unknown]): boolean =>
  !(
    (key.startsWith('DATABASE_URL') ||
      key === 'VOYAGE_API_KEY' ||
      key.startsWith('ANTHROPIC_') ||
      key.startsWith('CHAT_RATE_LIMIT_') ||
      key.startsWith('CONSENT_RATE_LIMIT_') ||
      key === 'TRUST_PROXY') &&
    (value === '' || (key === 'TRUST_PROXY' && String(value).trim() === ''))
  );

export const validateEnv = (raw: Record<string, unknown>): Env =>
  parseEnv(envSchema, Object.fromEntries(Object.entries(raw).filter(blankIsUnset)));
