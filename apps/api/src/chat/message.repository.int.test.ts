import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { conversations, messages, users, type Citation } from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { MessageRepository } from './message.repository.js';

describe('MessageRepository (real Postgres)', () => {
  let testDb: TestDb;
  let repo: MessageRepository;
  let userId: string;
  let otherUserId: string;

  beforeAll(async () => {
    testDb = await startTestDb();
    repo = new MessageRepository(testDb.db);
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  beforeEach(async () => {
    await testDb.db.delete(users); // cascades to conversations and messages
    const rows = await testDb.db.insert(users).values([{}, {}]).returning();
    userId = rows[0]?.id ?? '';
    otherUserId = rows[1]?.id ?? '';
  });

  it('creates a conversation owned by the user and finds it', async () => {
    const id = await repo.createConversation(userId);
    expect(await repo.findOwnedConversation(id, userId)).toBe(id);
    const [row] = await testDb.db.select().from(conversations).where(eq(conversations.id, id));
    expect(row?.userId).toBe(userId);
  });

  it('returns null for a conversation owned by another user', async () => {
    const id = await repo.createConversation(userId);
    expect(await repo.findOwnedConversation(id, otherUserId)).toBeNull();
  });

  it('returns null for an unknown conversation id', async () => {
    expect(
      await repo.findOwnedConversation('00000000-0000-4000-8000-000000000000', userId),
    ).toBeNull();
  });

  it('stores a user message with no prompt version or citations', async () => {
    const conversationId = await repo.createConversation(userId);
    const id = await repo.insertUserMessage(conversationId, randomUUID(), 'hello');
    const [row] = await testDb.db.select().from(messages).where(eq(messages.id, id));
    expect(row).toMatchObject({
      conversationId,
      role: 'user',
      content: 'hello',
      citations: [],
      promptVersion: null,
      guardrailDecision: null,
    });
  });

  it('stores an assistant message with citations and prompt version', async () => {
    const conversationId = await repo.createConversation(userId);
    const citations: Citation[] = [{ chunkId: 'c1', documentId: 'd1', source: 'a.md' }];
    const id = await repo.insertAssistantMessage({
      conversationId,
      content: 'answer [S1]',
      citations,
      promptVersion: 'answer-v1',
    });
    const [row] = await testDb.db.select().from(messages).where(eq(messages.id, id));
    expect(row).toMatchObject({
      role: 'assistant',
      content: 'answer [S1]',
      citations,
      promptVersion: 'answer-v1',
    });
  });

  it('rejects an assistant message without a prompt version (DB check)', async () => {
    const conversationId = await repo.createConversation(userId);
    await expect(
      repo.insertAssistantMessage({
        conversationId,
        content: 'x',
        citations: [],
        promptVersion: '',
      }),
    ).resolves.toBeTypeOf('string'); // empty string is still NOT NULL; the DB check is on NULL
    await expect(
      repo.insertAssistantMessage({
        conversationId,
        content: 'x',
        citations: [],
        // @ts-expect-error deliberately bypass the type to hit the DB check
        promptVersion: null,
      }),
    ).rejects.toThrow();
  });

  it('keeps insertion order by createdAt', async () => {
    const conversationId = await repo.createConversation(userId);
    const a = await repo.insertUserMessage(conversationId, randomUUID(), 'q');
    const b = await repo.insertAssistantMessage({
      conversationId,
      content: 'a',
      citations: [],
      promptVersion: 'answer-v1',
    });
    const c = await repo.insertUserMessage(conversationId, randomUUID(), 'q2');
    const rows = await testDb.db
      .select({ id: messages.id })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(asc(messages.createdAt));
    expect(rows.map((r) => r.id)).toEqual([a, b, c]);
  });

  describe('insertUserMessage dedupe (#121)', () => {
    const userRows = (conversationId: string) =>
      testDb.db
        .select()
        .from(messages)
        .where(and(eq(messages.conversationId, conversationId), eq(messages.role, 'user')));

    it('returns the same id and keeps one row on a retry, with the latest content', async () => {
      const cid = await repo.createConversation(userId);
      const clientMessageId = randomUUID();
      const a = await repo.insertUserMessage(cid, clientMessageId, 'first');
      const b = await repo.insertUserMessage(cid, clientMessageId, 'second');
      expect(b).toBe(a);
      const rows = await userRows(cid);
      expect(rows).toHaveLength(1);
      expect(rows[0]?.content).toBe('second');
    });

    it('keeps one row for two simultaneous identical inserts', async () => {
      const cid = await repo.createConversation(userId);
      const clientMessageId = randomUUID();
      const [a, b] = await Promise.all([
        repo.insertUserMessage(cid, clientMessageId, 'q'),
        repo.insertUserMessage(cid, clientMessageId, 'q'),
      ]);
      expect(a).toBe(b);
      expect(await userRows(cid)).toHaveLength(1);
    });

    it('treats the same clientMessageId in another conversation as a new row', async () => {
      const c1 = await repo.createConversation(userId);
      const c2 = await repo.createConversation(userId);
      const clientMessageId = randomUUID();
      const a = await repo.insertUserMessage(c1, clientMessageId, 'q');
      const b = await repo.insertUserMessage(c2, clientMessageId, 'q');
      expect(b).not.toBe(a);
    });
  });
});
