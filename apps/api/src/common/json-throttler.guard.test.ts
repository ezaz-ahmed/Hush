import { HttpException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ThrottlerStorageService, type ThrottlerLimitDetail } from '@nestjs/throttler';
import { rateLimitErrorSchema } from '@hush/shared';
import { describe, expect, it, vi } from 'vitest';
import { JsonThrottlerGuard } from './json-throttler.guard.js';

const ctxFor = (req: Record<string, unknown>, res: Record<string, unknown> = {}) =>
  ({ switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) }) as ExecutionContext;

describe('JsonThrottlerGuard.throwThrottlingException', () => {
  const guard = new JsonThrottlerGuard(
    [{ name: 'ip', limit: 1, ttl: 60_000 }],
    new ThrottlerStorageService(),
    new Reflector(),
  );
  const throwFn = (ctx: ExecutionContext, detail: Partial<ThrottlerLimitDetail>) =>
    (
      guard as unknown as {
        throwThrottlingException(c: ExecutionContext, d: unknown): Promise<void>;
      }
    ).throwThrottlingException(ctx, detail);

  it('sets Retry-After and throws a 429 with the shared body, without tracker data', async () => {
    const header = vi.fn();
    const detail = { timeToBlockExpire: 42, tracker: '203.0.113.9', key: 'secret-key' };
    const err: unknown = await throwFn(ctxFor({}, { header }), detail).catch((e: unknown) => e);

    expect(header).toHaveBeenCalledWith('Retry-After', 42);
    expect(err).toBeInstanceOf(HttpException);
    const { status, body } = {
      status: (err as HttpException).getStatus(),
      body: (err as HttpException).getResponse(),
    };
    expect(status).toBe(429);
    expect(rateLimitErrorSchema.parse(body)).toEqual({
      statusCode: 429,
      error: 'Too Many Requests',
      retryAfter: 42,
    });
    expect(JSON.stringify(body)).not.toContain('203.0.113.9');
  });
});
