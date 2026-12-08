import { describe, expect, it, vi } from 'vitest';
import * as audit from './audit.js';
import { AUDIT_ACTION, AUDIT_RESOURCE, appendAudit, auditSubject } from './audit.js';
import type { AuditTx } from './audit.js';

const fakeTx = () => {
  const values = vi.fn(async () => undefined);
  const insert = vi.fn(() => ({ values }));
  return { tx: { insert } as unknown as AuditTx, insert, values };
};

describe('appendAudit', () => {
  it('inserts exactly one row with exactly the entry fields', async () => {
    const { tx, insert, values } = fakeTx();
    const resourceId = '11111111-1111-4111-8111-111111111111';
    await appendAudit(tx, {
      actorType: 'system',
      actorId: null,
      action: AUDIT_ACTION.userDataDeleted,
      resourceType: AUDIT_RESOURCE.deletionRequest,
      resourceId,
    });
    expect(insert).toHaveBeenCalledTimes(1);
    expect(values).toHaveBeenCalledTimes(1);
    expect(values).toHaveBeenCalledWith({
      actorType: 'system',
      actorId: null,
      action: 'user_data.deleted',
      resourceType: 'deletion_request',
      resourceId,
    });
  });

  it('writes the pseudonymous subject id as actor for a user entry', async () => {
    const { tx, values } = fakeTx();
    await appendAudit(tx, {
      actorType: 'user',
      actorId: auditSubject('subject-1'),
      action: AUDIT_ACTION.consentWithdrawn,
      resourceType: AUDIT_RESOURCE.consent,
      resourceId: null,
    });
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ actorId: 'subject-1', action: 'consent.withdrawn' }),
    );
  });

  it('exposes constants and no update or delete function (insert only)', () => {
    expect(AUDIT_ACTION).toEqual({
      consentWithdrawn: 'consent.withdrawn',
      userDataDeleted: 'user_data.deleted',
    });
    expect(AUDIT_RESOURCE).toEqual({ consent: 'consent', deletionRequest: 'deletion_request' });
    expect(Object.keys(audit).sort()).toEqual(
      ['AUDIT_ACTION', 'AUDIT_RESOURCE', 'appendAudit', 'auditSubject'].sort(),
    );
  });
});
