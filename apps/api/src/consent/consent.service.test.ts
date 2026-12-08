import { PRIVACY_NOTICE_VERSION } from '@hush/shared';
import { describe, expect, it, vi } from 'vitest';
import { ConsentService } from './consent.service.js';
import type { ConsentRepository, ConsentTx } from './consent.repository.js';

const grantedAt = new Date('2026-01-02T03:04:05.000Z');

const setup = (existing: string[]) => {
  const tx = {
    userExists: vi.fn(async (id: string) => existing.includes(id)),
    createUser: vi.fn(async () => 'fresh-id'),
    insertConsent: vi.fn(async () => ({ noticeVersion: PRIVACY_NOTICE_VERSION, grantedAt })),
  } satisfies ConsentTx;
  const repo = {
    transaction: async <T>(fn: (t: ConsentTx) => Promise<T>) => fn(tx),
  } as unknown as ConsentRepository;
  return { tx, service: new ConsentService(repo) };
};

describe('ConsentService.grant', () => {
  it('keeps an existing user and inserts a consent for the current notice', async () => {
    const { tx, service } = setup(['u1']);
    const out = await service.grant('u1', 'chat');
    expect(out.userId).toBe('u1');
    expect(tx.createUser).not.toHaveBeenCalled();
    expect(tx.insertConsent).toHaveBeenCalledWith('u1', 'chat', PRIVACY_NOTICE_VERSION);
    expect(out.record).toEqual({
      purpose: 'chat',
      noticeVersion: PRIVACY_NOTICE_VERSION,
      grantedAt: grantedAt.toISOString(),
    });
  });

  it.each([
    ['no user id', undefined],
    ['a deleted or unknown user id', 'gone'],
  ])('creates a fresh user for %s and never reuses the id', async (_n, id) => {
    const { tx, service } = setup(['u1']);
    const out = await service.grant(id, 'chat');
    expect(out.userId).toBe('fresh-id');
    expect(tx.insertConsent).toHaveBeenCalledWith('fresh-id', 'chat', PRIVACY_NOTICE_VERSION);
  });

  it('does not look up a user when none is given', async () => {
    const { tx, service } = setup([]);
    await service.grant(undefined, 'chat');
    expect(tx.userExists).not.toHaveBeenCalled();
  });
});
