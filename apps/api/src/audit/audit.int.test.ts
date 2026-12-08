import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { auditLogs } from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { appendAudit, AUDIT_ACTION, AUDIT_RESOURCE, auditSubject } from './audit.js';

describe('audit_logs append-only (real Postgres)', () => {
  let testDb: TestDb;
  const entry = {
    actorType: 'system',
    actorId: auditSubject('subject-1'),
    action: AUDIT_ACTION.consentWithdrawn,
    resourceType: AUDIT_RESOURCE.consent,
    resourceId: null,
  } as const;

  beforeAll(async () => {
    testDb = await startTestDb();
  });
  // Re-seed so each case sees rows even if a previous tamper wrongly succeeded.
  beforeEach(async () => {
    await appendAudit(testDb.db, entry);
  });
  afterAll(async () => {
    await testDb?.stop();
  });

  const snapshot = () => testDb.db.select().from(auditLogs).orderBy(auditLogs.id);

  it('appendAudit still inserts', async () => {
    const before = await snapshot();
    await appendAudit(testDb.db, entry);
    expect(await snapshot()).toHaveLength(before.length + 1);
  });

  it.each([
    ['UPDATE', (db: TestDb['db']) => db.update(auditLogs).set({ action: 'tampered' })],
    ['DELETE', (db: TestDb['db']) => db.delete(auditLogs)],
    ['TRUNCATE', (db: TestDb['db']) => db.execute(sql`TRUNCATE audit_logs`)],
  ])('%s is rejected and rows stay unchanged', async (_name, tamper) => {
    const before = await snapshot();
    expect(before.length).toBeGreaterThan(0);
    // Drizzle wraps the driver error; the Postgres message is on `cause`.
    const err: unknown = await Promise.resolve(tamper(testDb.db)).then(
      () => undefined,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(Error);
    expect((err as Error).cause).toMatchObject({ message: 'audit_logs is append-only' });
    expect(await snapshot()).toEqual(before);
  });
});
