import { PRIVACY_NOTICE_VERSION, deletionReceiptSchema } from '@hush/shared';
import { describe, expect, it, vi } from 'vitest';
import { ConsentService } from './consent.service.js';
import type { ConsentLatest, ConsentRepository, ConsentTx } from './consent.repository.js';

const grantedAt = new Date('2026-01-02T03:04:05.000Z');

const setup = (existing: string[]) => {
  const tx = {
    userExists: vi.fn(async (id: string) => existing.includes(id)),
    createUser: vi.fn(async () => 'fresh-id'),
    insertConsent: vi.fn(async () => ({ noticeVersion: PRIVACY_NOTICE_VERSION, grantedAt })),
    lockUser: vi.fn(async () => null as { id: string; auditSubjectId: string } | null),
    latestActive: vi.fn(async () => null as ConsentLatest | null),
    deleteUserData: vi.fn(async () => ({ requestedAt: '2026-01-02T03:04:05.000Z' })),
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

describe('ConsentService.withdraw', () => {
  const active = (noticeVersion: string): ConsentLatest => ({
    purpose: 'chat',
    noticeVersion,
    grantedAt,
    withdrawnAt: null,
  });
  const user = { id: 'u1', auditSubjectId: 'a1' };
  const writes = (tx: ReturnType<typeof setup>['tx']) =>
    tx.createUser.mock.calls.length +
    tx.insertConsent.mock.calls.length +
    tx.deleteUserData.mock.calls.length;

  it('locks the user, checks active consent, then deletes, in that order', async () => {
    const { tx, service } = setup([]);
    tx.lockUser.mockResolvedValue(user);
    tx.latestActive.mockResolvedValue(active(PRIVACY_NOTICE_VERSION));
    const out = await service.withdraw('u1');
    expect(tx.lockUser.mock.invocationCallOrder[0]).toBeLessThan(
      tx.latestActive.mock.invocationCallOrder[0] ?? 0,
    );
    expect(tx.latestActive.mock.invocationCallOrder[0]).toBeLessThan(
      tx.deleteUserData.mock.invocationCallOrder[0] ?? 0,
    );
    expect(tx.deleteUserData).toHaveBeenCalledWith(user, 'consent-withdrawn');
    expect(deletionReceiptSchema.parse(out)).toEqual({ requestedAt: '2026-01-02T03:04:05.000Z' });
  });

  it("returns 'no-user' with zero writes and no consent lookup", async () => {
    const { tx, service } = setup([]);
    expect(await service.withdraw('u1')).toBe('no-user');
    expect(tx.latestActive).not.toHaveBeenCalled();
    expect(writes(tx)).toBe(0);
  });

  it("returns 'no-consent' with zero writes when there is no active consent", async () => {
    const { tx, service } = setup([]);
    tx.lockUser.mockResolvedValue(user);
    expect(await service.withdraw('u1')).toBe('no-consent');
    expect(writes(tx)).toBe(0);
  });

  it('still deletes when the active consent is for an older notice version', async () => {
    const { tx, service } = setup([]);
    tx.lockUser.mockResolvedValue(user);
    tx.latestActive.mockResolvedValue(active('v0-old'));
    const out = await service.withdraw('u1');
    expect(tx.deleteUserData).toHaveBeenCalledTimes(1);
    expect(deletionReceiptSchema.safeParse(out).success).toBe(true);
  });
});
