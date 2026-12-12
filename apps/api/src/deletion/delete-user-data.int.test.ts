import { randomUUID } from 'node:crypto';
import { eq, inArray, or, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MessageRepository } from '../chat/message.repository.js';
import {
  auditLogs,
  consents,
  conversations,
  deletionRequests,
  messages,
  users,
} from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { deleteUserData } from './delete-user-data.js';

interface Seeded {
  userId: string;
  auditSubjectId: string;
  conversationIds: string[];
  text: string;
}

describe('deleteUserData (real Postgres)', () => {
  let testDb: TestDb;
  let repo: MessageRepository;

  beforeAll(async () => {
    testDb = await startTestDb();
    repo = new MessageRepository(testDb.db);
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  beforeEach(async () => {
    await testDb.db.delete(deletionRequests);
    await testDb.db.delete(users);
  });

  async function seed(label: string): Promise<Seeded> {
    const { db } = testDb;
    const [user] = await db.insert(users).values({}).returning();
    if (!user) throw new Error('no user');
    await db.insert(consents).values({ userId: user.id, noticeVersion: 'v1', purpose: 'chat' });
    const text = `private-${label}-text`;
    const conversationIds: string[] = [];
    for (let i = 0; i < 2; i++) {
      const cid = await repo.createConversation(user.id);
      await repo.insertUserMessage(cid, randomUUID(), `${text}-${i}`);
      conversationIds.push(cid);
    }
    return {
      userId: user.id,
      auditSubjectId: user.auditSubjectId,
      conversationIds,
      text,
    };
  }

  const counts = async (s: Seeded) => {
    const { db } = testDb;
    const n = async (q: Promise<unknown[]>) => (await q).length;
    return {
      users: await n(db.select().from(users).where(eq(users.id, s.userId))),
      consents: await n(db.select().from(consents).where(eq(consents.userId, s.userId))),
      conversations: await n(
        db.select().from(conversations).where(eq(conversations.userId, s.userId)),
      ),
      messages: await n(
        db.select().from(messages).where(inArray(messages.conversationId, s.conversationIds)),
      ),
    };
  };

  it('deletes A completely, leaves B intact, and records a PII-free trail', async () => {
    const a = await seed('A');
    const b = await seed('B');

    const { requestedAt } = await testDb.db.transaction((tx) =>
      deleteUserData(tx, { id: a.userId, auditSubjectId: a.auditSubjectId }, 'consent-withdrawn'),
    );

    expect(await counts(a)).toEqual({ users: 0, consents: 0, conversations: 0, messages: 0 });
    expect(await counts(b)).toEqual({ users: 1, consents: 1, conversations: 2, messages: 2 });

    const requests = await testDb.db.select().from(deletionRequests);
    expect(requests).toHaveLength(1);
    const request = requests[0];
    expect(request?.userId).toBeNull();
    expect(request?.completedAt).not.toBeNull();
    expect(request?.completedAt?.getTime()).toBeGreaterThanOrEqual(
      request?.requestedAt.getTime() ?? Infinity,
    );
    // Compared in SQL: JS Date truncates to ms, which would hide a missing date_trunc.
    const matched = await testDb.db
      .select({ id: deletionRequests.id })
      .from(deletionRequests)
      .where(sql`${deletionRequests.requestedAt} = ${requestedAt}::timestamptz`);
    expect(matched).toHaveLength(1);

    // Scoped to this test's own rows: audit_logs is never wiped (append-only from #43).
    const audit = await testDb.db
      .select()
      .from(auditLogs)
      .where(
        or(eq(auditLogs.actorId, a.auditSubjectId), eq(auditLogs.resourceId, request?.id ?? '')),
      )
      .orderBy(auditLogs.createdAt);
    expect(audit).toHaveLength(2);
    expect(audit[0]).toMatchObject({
      actorType: 'user',
      actorId: a.auditSubjectId,
      action: 'consent.withdrawn',
      resourceType: 'consent',
      resourceId: null,
    });
    expect(audit[1]).toMatchObject({
      actorType: 'system',
      actorId: null,
      action: 'user_data.deleted',
      resourceType: 'deletion_request',
      resourceId: request?.id,
    });

    const serialised = JSON.stringify(audit);
    expect(serialised).not.toContain(a.userId);
    expect(serialised).not.toContain(a.text);
    const linked = await testDb.db
      .select()
      .from(users)
      .where(eq(users.auditSubjectId, a.auditSubjectId));
    expect(linked).toHaveLength(0);
  });

  it('rolls back everything when a later step fails', async () => {
    const a = await seed('A');
    const auditBefore = (await testDb.db.select().from(auditLogs)).length;
    const trigger = `test_fail_audit_${Math.random().toString(36).slice(2, 10)}`;
    await testDb.db.execute(
      sql.raw(`CREATE FUNCTION ${trigger}() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN
          IF NEW.action = 'user_data.deleted' THEN RAISE EXCEPTION 'forced failure'; END IF;
          RETURN NEW;
        END $$`),
    );
    await testDb.db.execute(
      sql.raw(
        `CREATE TRIGGER ${trigger} BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION ${trigger}()`,
      ),
    );
    try {
      await expect(
        testDb.db.transaction((tx) =>
          deleteUserData(
            tx,
            { id: a.userId, auditSubjectId: a.auditSubjectId },
            'consent-withdrawn',
          ),
        ),
      ).rejects.toThrow();
    } finally {
      await testDb.db.execute(sql.raw(`DROP TRIGGER ${trigger} ON audit_logs`));
      await testDb.db.execute(sql.raw(`DROP FUNCTION ${trigger}()`));
    }

    expect(await counts(a)).toEqual({ users: 1, consents: 1, conversations: 2, messages: 2 });
    expect(await testDb.db.select().from(deletionRequests)).toHaveLength(0);
    expect(await testDb.db.select().from(auditLogs)).toHaveLength(auditBefore);
  });
});
