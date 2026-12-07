import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { chatThrottlers } from './chat-throttlers.js';

const USER_ID = '7b1f4c2e-5d3a-4e8b-9c1d-2a6f8e0b4d37';

const ctxFor = (req: Record<string, unknown>, res: Record<string, unknown> = {}) =>
  ({ switchToHttp: () => ({ getRequest: () => req, getResponse: () => res }) }) as ExecutionContext;

describe('chatThrottlers', () => {
  const [ip, user] = chatThrottlers({ perIp: 30, perUser: 10 });
  if (!ip || !user) throw new Error('expected two throttlers');

  it('builds an ip and a user throttler with a 60 s window', () => {
    expect(ip).toMatchObject({ name: 'ip', limit: 30, ttl: 60_000, setHeaders: false });
    expect(user).toMatchObject({ name: 'user', limit: 10, ttl: 60_000, setHeaders: false });
  });

  it('leaves the ip tracker to the library default', () => {
    expect(ip.getTracker).toBeUndefined();
    expect(ip.skipIf).toBeUndefined();
  });

  it('tracks the user throttler by userId', async () => {
    const ctx = ctxFor({});
    expect(await user.getTracker?.({ userId: USER_ID }, ctx)).toBe(USER_ID);
  });

  it.each([
    ['absent', undefined],
    ['not a string', 42],
    ['not a uuid', 'alice'],
  ])('skips the user throttler when userId is %s', async (_label, userId) => {
    expect(await user.skipIf?.(ctxFor({ userId }))).toBe(true);
  });

  it('does not skip the user throttler for a valid uuid', async () => {
    expect(await user.skipIf?.(ctxFor({ userId: USER_ID }))).toBe(false);
  });
});
