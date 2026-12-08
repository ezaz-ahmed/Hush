import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { consentRequiredErrorSchema, PRIVACY_NOTICE_VERSION } from '@hush/shared';
import { describe, expect, it } from 'vitest';
import type { ConsentRow } from './consent-valid.js';
import { ConsentGuard } from './consent.guard.js';
import type { ConsentReader } from './consent.tokens.js';

const USER = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';

const run = async (userId: string | undefined, latest: ConsentRow | undefined) => {
  const calls: Array<[string, string]> = [];
  const reader: ConsentReader = {
    latest: (id, purpose) => {
      calls.push([id, purpose]);
      return Promise.resolve(latest);
    },
  };
  const ctx = {
    switchToHttp: () => ({ getRequest: () => ({ userId }) }),
  } as unknown as ExecutionContext;
  const result = await new ConsentGuard(reader).canActivate(ctx).then(
    (v) => ({ ok: v }),
    (e: unknown) => ({ err: e }),
  );
  return { result, calls };
};

const row = (over: Partial<ConsentRow> = {}): ConsentRow => ({
  noticeVersion: PRIVACY_NOTICE_VERSION,
  withdrawnAt: null,
  ...over,
});

describe('ConsentGuard', () => {
  it('401 without a userId, and never queries consent', async () => {
    const { result, calls } = await run(undefined, row());
    expect(result).toHaveProperty('err');
    expect((result as { err: unknown }).err).toBeInstanceOf(UnauthorizedException);
    expect(calls).toEqual([]);
  });

  it.each([
    ['no record', undefined],
    ['withdrawn', row({ withdrawnAt: new Date() })],
    ['old notice version', row({ noticeVersion: 'v0' })],
  ])('403 consent_required for %s', async (_n, latest) => {
    const { result } = await run(USER, latest);
    const err = (result as { err: unknown }).err;
    expect(err).toBeInstanceOf(ForbiddenException);
    const body = (err as ForbiddenException).getResponse();
    expect(consentRequiredErrorSchema.safeParse(body).success).toBe(true);
  });

  it('passes for current, non-withdrawn consent, looking up the chat purpose', async () => {
    const { result, calls } = await run(USER, row());
    expect(result).toEqual({ ok: true });
    expect(calls).toEqual([[USER, 'chat']]);
  });
});
