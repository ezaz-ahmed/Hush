import { NotFoundException } from '@nestjs/common';
import type { DeletionReceipt } from '@hush/shared';
import type { FastifyReply } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { USER_COOKIE } from '../identity/identity.js';
import type { ConsentRepository } from './consent.repository.js';
import { ConsentController } from './consent.controller.js';
import type { ConsentService } from './consent.service.js';

const USER = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';

const run = async (outcome: DeletionReceipt | 'no-consent' | 'no-user') => {
  const clearCookie = vi.fn();
  const service = { withdraw: vi.fn().mockResolvedValue(outcome) } as unknown as ConsentService;
  const controller = new ConsentController(service, {} as ConsentRepository);
  const result = await controller.withdraw(USER, { clearCookie } as unknown as FastifyReply).then(
    (v) => ({ ok: v }),
    (e: unknown) => ({ err: e }),
  );
  return { result, clearCookie };
};

describe('ConsentController.withdraw', () => {
  it('returns the receipt and clears the cookie', async () => {
    const receipt: DeletionReceipt = { requestedAt: '2026-01-02T03:04:05.000Z' };
    const { result, clearCookie } = await run(receipt);
    expect(result).toEqual({ ok: receipt });
    expect(clearCookie).toHaveBeenCalledWith(USER_COOKIE, { path: '/' });
  });

  it('404 and clears the cookie for no-user', async () => {
    const { result, clearCookie } = await run('no-user');
    expect((result as { err: unknown }).err).toBeInstanceOf(NotFoundException);
    expect(clearCookie).toHaveBeenCalledWith(USER_COOKIE, { path: '/' });
  });

  it('404 and leaves the cookie for no-consent', async () => {
    const { result, clearCookie } = await run('no-consent');
    expect((result as { err: unknown }).err).toBeInstanceOf(NotFoundException);
    expect(clearCookie).not.toHaveBeenCalled();
  });
});
