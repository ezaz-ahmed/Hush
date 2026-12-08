import { eq, sql } from 'drizzle-orm';
import { appendAudit, AUDIT_ACTION, AUDIT_RESOURCE, auditSubject } from '../audit/audit.js';
import type { Db } from '../database/database.module.js';
import { deletionRequests, users } from '../database/schema.js';

/** Runs inside the caller's transaction; the caller locks the user and checks consent first. */
export type DeletionTx = Pick<Db, 'insert' | 'update' | 'delete'>;

const REASON_ACTION = { 'consent-withdrawn': AUDIT_ACTION.consentWithdrawn } as const;

/** Only `consent-withdrawn` exists until #47 adds its own reason and audit action. */
export type DeletionReason = keyof typeof REASON_ACTION;

/**
 * Deletes the user row; FK cascades remove consents, conversations and messages
 * (content is never read). The audit rows carry only the pseudonym and the request id.
 */
export async function deleteUserData(
  tx: DeletionTx,
  user: { id: string; auditSubjectId: string },
  reason: DeletionReason,
): Promise<{ requestedAt: string }> {
  const [request] = await tx
    .insert(deletionRequests)
    .values({
      userId: user.id,
      // ms precision: the receipt's ISO string must round-trip to the stored value exactly.
      requestedAt: sql`date_trunc('milliseconds', now())`,
    })
    .returning({ id: deletionRequests.id, requestedAt: deletionRequests.requestedAt });
  if (!request) throw new Error('insert returned no row');

  await appendAudit(tx, {
    actorType: 'user',
    actorId: auditSubject(user.auditSubjectId),
    action: REASON_ACTION[reason],
    resourceType: AUDIT_RESOURCE.consent,
    resourceId: null,
  });
  await appendAudit(tx, {
    actorType: 'system',
    actorId: null,
    action: AUDIT_ACTION.userDataDeleted,
    resourceType: AUDIT_RESOURCE.deletionRequest,
    resourceId: request.id,
  });

  await tx.delete(users).where(eq(users.id, user.id));
  await tx
    .update(deletionRequests)
    .set({ completedAt: sql`clock_timestamp()` })
    .where(eq(deletionRequests.id, request.id));

  return { requestedAt: request.requestedAt.toISOString() };
}
