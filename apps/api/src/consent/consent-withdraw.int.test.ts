import { randomUUID } from 'node:crypto';
import { unsign } from '@fastify/cookie';
import { Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { eq, inArray, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRIVACY_NOTICE_VERSION, consentRecordSchema, deletionReceiptSchema } from '@hush/shared';
import { configureApp } from '../app.setup.js';
import { CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER } from '../chat/chat.tokens.js';
import { classifierReplying } from '../chat/testing/classifier-mock.js';
import { ChatModule } from '../chat/chat.module.js';
import { MessageRepository } from '../chat/message.repository.js';
import { DB, type Db } from '../database/database.module.js';
import * as schema from '../database/schema.js';
import {
  auditLogs,
  consents,
  conversations,
  deletionRequests,
  messages,
  users,
} from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { FakeEmbeddingProvider } from '../embedding/fake-embedding-provider.js';
import { USER_COOKIE } from '../identity/identity.js';
import { signedUserCookie } from '../identity/testing/signed-cookie.js';
import { MockLlmProvider } from '../llm/mock-llm-provider.js';

const SECRET = 'test-cookie-secret-at-least-32-characters-long';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

interface Seeded {
  userId: string;
  auditSubjectId: string;
  conversationIds: string[];
  text: string;
  cookie: string;
}

describe('DELETE /consent (real Postgres, real Fastify, real signed cookies)', () => {
  let testDb: TestDb;
  let app: NestFastifyApplication;
  let llm: MockLlmProvider;
  let embedder: FakeEmbeddingProvider;
  let repo: MessageRepository;
  let label = 0;

  const del = (cookie?: string) =>
    app.inject({ method: 'DELETE', url: '/consent', headers: cookie ? { cookie } : {} });
  const get = (cookie?: string) =>
    app.inject({ method: 'GET', url: '/consent', headers: cookie ? { cookie } : {} });
  const post = (url: string, body: unknown, cookie?: string) =>
    app.inject({
      method: 'POST',
      url,
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      payload: JSON.stringify(body),
    });

  /** True when the response clears hush_uid: Max-Age=0 or a past Expires, with Path=/. */
  const clearsCookie = (res: { headers: Record<string, unknown> }) => {
    const header = [res.headers['set-cookie']]
      .flat()
      .find((c) => String(c).startsWith(USER_COOKIE));
    if (!header) return false;
    const h = String(header);
    const expires = /Expires=([^;]+)/i.exec(h)?.[1];
    const expired =
      /Max-Age=0\b/i.test(h) || (!!expires && new Date(expires).getTime() < Date.now());
    return expired && /Path=\/(;|$)/i.test(h);
  };

  /** A user with consent and two conversations holding recognisable messages. */
  async function seed(opts: { noticeVersion?: string; withdrawnAt?: Date } = {}): Promise<Seeded> {
    const [user] = await testDb.db.insert(users).values({}).returning();
    if (!user) throw new Error('no user');
    await testDb.db.insert(consents).values({
      userId: user.id,
      purpose: 'chat',
      noticeVersion: opts.noticeVersion ?? PRIVACY_NOTICE_VERSION,
      withdrawnAt: opts.withdrawnAt,
    });
    const text = `private-${++label}-${Math.random().toString(36).slice(2, 8)}`;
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
      cookie: signedUserCookie(user.id, SECRET),
    };
  }

  /** Seeds a user whose chat consent history is [older, newer] with explicit timestamps. */
  async function seedHistory(older: { withdrawn: boolean }, newer: { withdrawn: boolean }) {
    const a = await seed();
    const t = (m: number) => new Date(Date.now() - m * 60_000);
    await testDb.db
      .update(consents)
      .set({ grantedAt: t(20), withdrawnAt: older.withdrawn ? t(15) : null })
      .where(eq(consents.userId, a.userId));
    await testDb.db.insert(consents).values({
      userId: a.userId,
      purpose: 'chat',
      noticeVersion: PRIVACY_NOTICE_VERSION,
      grantedAt: t(10),
      withdrawnAt: newer.withdrawn ? t(5) : null,
    });
    return a;
  }

  const rowCounts = async (s: Seeded) => {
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
  const intact = { users: 1, consents: 1, conversations: 2, messages: 2 };
  const gone = { users: 0, consents: 0, conversations: 0, messages: 0 };
  // audit_logs is never wiped (#43 makes it append-only), so compare totals before and after.
  const globalCounts = async () => ({
    requests: (await testDb.db.select().from(deletionRequests)).length,
    audit: (await testDb.db.select().from(auditLogs)).length,
  });

  beforeAll(async () => {
    testDb = await startTestDb();
    repo = new MessageRepository(testDb.db);
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  beforeEach(async () => {
    llm = new MockLlmProvider(['Open 9 to 5 ', '[S1].']);
    embedder = new FakeEmbeddingProvider();
    const db: Db = drizzle({
      client: new Pool({ connectionString: testDb.db.$client.options.connectionString }),
      schema,
    });
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              COOKIE_SECRET: SECRET,
              CHAT_RATE_LIMIT_PER_USER: 1000,
              CHAT_RATE_LIMIT_PER_IP: 1000,
              CONSENT_RATE_LIMIT_PER_IP: 1000,
            }),
          ],
        }),
        ChatModule, // imports ConsentModule; chat is not mounted in AppModule
      ],
    })
      .overrideProvider(DB)
      .useValue(db)
      .overrideProvider(LLM_PROVIDER)
      .useValue(llm)
      .overrideProvider(CLASSIFIER_LLM_PROVIDER)
      .useValue(classifierReplying('allowed'))
      .overrideProvider(EMBEDDING_PROVIDER)
      .useValue(embedder)
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  describe('401', () => {
    it('no cookie: 401, nothing written', async () => {
      const a = await seed();
      const before = await globalCounts();
      expect((await del()).statusCode).toBe(401);
      expect(await rowCounts(a)).toEqual(intact);
      expect(await globalCounts()).toEqual(before);
    });

    it('forged cookie (wrong secret, unsigned): 401, nothing deleted', async () => {
      const a = await seed();
      const before = await globalCounts();
      const wrong = signedUserCookie(a.userId, 'wrong-secret-wrong-secret-wrong-secret');
      expect((await del(wrong)).statusCode).toBe(401);
      expect((await del(`${USER_COOKIE}=${a.userId}`)).statusCode).toBe(401);
      expect(await rowCounts(a)).toEqual(intact);
      expect(await globalCounts()).toEqual(before);
    });
  });

  describe('404 with zero writes, cookie not cleared (user exists)', () => {
    it('user with no consent', async () => {
      const [u] = await testDb.db.insert(users).values({}).returning();
      const before = await globalCounts();
      const res = await del(signedUserCookie(u?.id ?? '', SECRET));
      expect(res.statusCode).toBe(404);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(
        await testDb.db
          .select()
          .from(users)
          .where(eq(users.id, u?.id ?? '')),
      ).toHaveLength(1);
      expect(await globalCounts()).toEqual(before);
    });

    it('latest consent already withdrawn', async () => {
      const a = await seed({ withdrawnAt: new Date() });
      const before = await globalCounts();
      const res = await del(a.cookie);
      expect(res.statusCode).toBe(404);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(await rowCounts(a)).toEqual(intact);
      expect(await globalCounts()).toEqual(before);
    });

    it('older active + newer withdrawn: the latest row wins, so 404', async () => {
      const a = await seedHistory({ withdrawn: false }, { withdrawn: true });
      const before = await globalCounts();
      const res = await del(a.cookie);
      expect(res.statusCode).toBe(404);
      expect(res.headers['set-cookie']).toBeUndefined();
      expect(await rowCounts(a)).toEqual({ ...intact, consents: 2 });
      expect(await globalCounts()).toEqual(before);
    });
  });

  describe('privacy: A withdraws, B is untouched', () => {
    it('deletes A completely, keeps B, and leaves a PII-free trail', async () => {
      const a = await seed();
      const b = await seed();
      const before = await globalCounts();

      const res = await del(a.cookie);
      expect(res.statusCode).toBe(202);
      const receipt = deletionReceiptSchema.parse(res.json());
      expect(clearsCookie(res)).toBe(true);

      expect(await rowCounts(a)).toEqual(gone);
      expect(await rowCounts(b)).toEqual(intact);

      const after = await globalCounts();
      expect(after.requests).toBe(before.requests + 1);
      expect(after.audit).toBe(before.audit + 2);

      const [request] = await testDb.db
        .select()
        .from(deletionRequests)
        .where(eq(deletionRequests.requestedAt, new Date(receipt.requestedAt)));
      expect(request?.userId).toBeNull();
      expect(request?.completedAt).not.toBeNull();
      expect(request?.completedAt?.getTime()).toBeGreaterThanOrEqual(
        request?.requestedAt.getTime() ?? Infinity,
      );

      const audit = await testDb.db
        .select()
        .from(auditLogs)
        .where(
          or(
            eq(auditLogs.actorId, a.auditSubjectId),
            eq(auditLogs.resourceId, request?.id ?? '00000000-0000-4000-8000-000000000000'),
          ),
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
      expect(serialised).not.toContain(a.cookie.split('=')[1] ?? 'unreachable');
      expect(serialised).not.toContain(a.text);
      expect(
        await testDb.db.select().from(users).where(eq(users.auditSubjectId, a.auditSubjectId)),
      ).toHaveLength(0);
    });
  });

  describe("after deletion, with A's old cookie", () => {
    it('GET 404; DELETE 404 with cookie cleared and no new rows; POST 201 with a new user; chat 403 with no provider calls', async () => {
      const a = await seed();
      expect((await del(a.cookie)).statusCode).toBe(202);
      const before = await globalCounts();

      expect((await get(a.cookie)).statusCode).toBe(404);

      const again = await del(a.cookie);
      expect(again.statusCode).toBe(404);
      expect(clearsCookie(again)).toBe(true); // Decision 4: the user is gone, the cookie is dead
      expect(await globalCounts()).toEqual(before);

      const chat = await post(
        '/chat',
        { clientMessageId: randomUUID(), message: 'hello there' },
        a.cookie,
      );
      expect(chat.statusCode).toBe(403);
      expect(embedder.calls).toHaveLength(0);
      expect(llm.calls).toHaveLength(0);

      const grant = await post(
        '/consent',
        { purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION },
        a.cookie,
      );
      expect(grant.statusCode).toBe(201);
      consentRecordSchema.parse(grant.json());
      const raw = [grant.headers['set-cookie']]
        .flat()
        .find((c) => String(c).startsWith(USER_COOKIE));
      expect(raw).toBeDefined();
      const value = decodeURIComponent(
        String(raw)
          .split(';')[0]
          ?.slice(USER_COOKIE.length + 1) ?? '',
      );
      const unsigned = unsign(value, SECRET);
      expect(unsigned.valid).toBe(true);
      const newId = unsigned.value ?? '';
      expect(newId).toMatch(UUID_RE);
      expect(newId).not.toBe(a.userId);
      expect(await testDb.db.select().from(users).where(eq(users.id, newId))).toHaveLength(1);
    });
  });

  it('stale notice version: an active consent on an old version still withdraws', async () => {
    const a = await seed({ noticeVersion: 'v0' });
    const res = await del(a.cookie);
    expect(res.statusCode).toBe(202);
    deletionReceiptSchema.parse(res.json());
    expect(await rowCounts(a)).toEqual(gone);
  });

  it('older withdrawn + newer active: the latest row wins, so 202 and the user is deleted', async () => {
    const a = await seedHistory({ withdrawn: true }, { withdrawn: false });
    const res = await del(a.cookie);
    expect(res.statusCode).toBe(202);
    deletionReceiptSchema.parse(res.json());
    expect(await rowCounts(a)).toEqual(gone);
  });

  it('two parallel DELETEs: exactly one 202 and one 404, one request, two audit rows', async () => {
    const a = await seed();
    const before = await globalCounts();
    // Hold the user row lock so both requests are blocked on it, then release: proves the lock serialises them.
    const blocker = new Pool({ connectionString: testDb.db.$client.options.connectionString });
    const conn = await blocker.connect();
    let results;
    try {
      await conn.query('BEGIN');
      await conn.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [a.userId]);
      const pending = [del(a.cookie), del(a.cookie)];
      await new Promise((r) => setTimeout(r, 200));
      await conn.query('COMMIT');
      results = await Promise.all(pending);
    } finally {
      conn.release();
      await blocker.end();
    }
    expect(results.map((r) => r.statusCode).sort()).toEqual([202, 404]);
    const after = await globalCounts();
    expect(after.requests).toBe(before.requests + 1);
    expect(after.audit).toBe(before.audit + 2);
    expect(await rowCounts(a)).toEqual(gone);
  });

  it('a failure mid-deletion rolls everything back: 500, A intact, no request or audit rows', async () => {
    const a = await seed();
    const before = await globalCounts();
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
      const res = await del(a.cookie);
      expect(res.statusCode).toBe(500);
    } finally {
      await testDb.db.execute(sql.raw(`DROP TRIGGER ${trigger} ON audit_logs`));
      await testDb.db.execute(sql.raw(`DROP FUNCTION ${trigger}()`));
    }
    expect(await rowCounts(a)).toEqual(intact);
    expect(await globalCounts()).toEqual(before);
  });

  it('logs neither the user id, the cookie value nor message content', async () => {
    const spies = [
      vi.spyOn(Logger.prototype, 'log'),
      vi.spyOn(Logger.prototype, 'warn'),
      vi.spyOn(Logger.prototype, 'error'),
      vi.spyOn(Logger.prototype, 'debug'),
      vi.spyOn(Logger.prototype, 'verbose'),
      vi.spyOn(Logger.prototype, 'fatal'),
    ];
    const a = await seed();
    await del(a.cookie);
    await del(a.cookie);
    await del(`${USER_COOKIE}=forged`);
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    expect(logged).not.toContain(a.userId);
    expect(logged).not.toContain(a.cookie.split('=')[1] ?? 'unreachable');
    expect(logged).not.toContain(a.text);
  });
});
