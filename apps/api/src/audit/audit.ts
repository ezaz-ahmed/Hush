import type { Db } from '../database/database.module.js';
import { auditLogs } from '../database/schema.js';

// Append-only (rule 4): this module only inserts, and a DB trigger (migration 0003) rejects UPDATE, DELETE and TRUNCATE on audit_logs. Never add an update or delete here.

export const AUDIT_ACTION = {
  consentWithdrawn: 'consent.withdrawn',
  userDataDeleted: 'user_data.deleted',
} as const;
export type AuditAction = (typeof AUDIT_ACTION)[keyof typeof AUDIT_ACTION];

export const AUDIT_RESOURCE = {
  consent: 'consent',
  deletionRequest: 'deletion_request',
} as const;
export type AuditResource = (typeof AUDIT_RESOURCE)[keyof typeof AUDIT_RESOURCE];

/** `users.audit_subject_id` only. Branded so a plain string (e.g. `users.id`) does not compile. */
export type AuditSubjectId = string & { readonly __brand: 'AuditSubjectId' };
/** Call only with a value read from `users.audit_subject_id`. */
export const auditSubject = (id: string): AuditSubjectId => id as AuditSubjectId;

export interface AuditEntry {
  actorType: 'user' | 'admin' | 'system';
  actorId: AuditSubjectId | null;
  action: AuditAction;
  resourceType: AuditResource;
  /** A resource row id, never a user id. */
  resourceId: string | null;
}

/** A Drizzle db or transaction: only `insert` is reachable, so no update or delete. */
export type AuditTx = Pick<Db, 'insert'>;

export async function appendAudit(tx: AuditTx, entry: AuditEntry): Promise<void> {
  await tx.insert(auditLogs).values({
    actorType: entry.actorType,
    actorId: entry.actorId,
    action: entry.action,
    resourceType: entry.resourceType,
    resourceId: entry.resourceId,
  });
}
