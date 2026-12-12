import { randomUUID } from 'node:crypto';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRIVACY_NOTICE_VERSION } from '@hush/shared';
import { configureApp } from './app.setup.js';
import { classifierReplying } from './chat/testing/classifier-mock.js';
import type { Db } from './database/database.module.js';
import * as schema from './database/schema.js';
import { chunks, consents, documents, messages, users } from './database/schema.js';
import { startTestDb, type TestDb } from './database/testing/test-db.js';
import { FakeEmbeddingProvider } from './embedding/fake-embedding-provider.js';
import { signedUserCookie } from './identity/testing/signed-cookie.js';
import { MockLlmProvider } from './llm/mock-llm-provider.js';
import { EMERGENCY_VERSION } from './prompts/emergency.js';
import { REFUSALS } from './prompts/refusal.js';

const SECRET = 'test-cookie-secret-0123456789-abcdefghij'; // vitest.config.ts env
const QUESTION = 'what is the clinic opening hours marker-7f3a';
const USER_LIMIT = 3;

// Whole app: AppModule + configureApp, real Postgres, real cookie plugin, mock LLM, fake embedder.
describe('POST /chat through AppModule', () => {
  let testDb: TestDb;
  let app: NestFastifyApplication;
  let llm: MockLlmProvider;
  let userId: string;
  let cookie: string;

  const post = (message: string, withCookie: string | undefined = cookie) =>
    app.inject({
      method: 'POST',
      url: '/chat',
      headers: {
        'content-type': 'application/json',
        ...(withCookie ? { cookie: withCookie } : {}),
      },
      payload: JSON.stringify({ clientMessageId: randomUUID(), message }),
    });
  const grant = () =>
    testDb.db
      .insert(consents)
      .values({ userId, purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION });

  beforeAll(async () => {
    testDb = await startTestDb();
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  beforeEach(async () => {
    vi.stubEnv('CHAT_RATE_LIMIT_PER_USER', String(USER_LIMIT));
    vi.stubEnv('CHAT_RATE_LIMIT_PER_IP', '1000');
    vi.stubEnv('CONSENT_RATE_LIMIT_PER_IP', '1000');
    vi.resetModules(); // env is read when AppModule's ConfigModule loads
    await testDb.db.delete(users);
    await testDb.db.delete(documents);
    const [user] = await testDb.db.insert(users).values({}).returning();
    userId = user?.id ?? '';
    cookie = signedUserCookie(userId, SECRET);
    const [doc] = await testDb.db
      .insert(documents)
      .values({
        source: 'hours.md',
        title: 'Hours',
        license: 'LicenseRef-Hush-Original',
        contentHash: 'h',
      })
      .returning();
    const [vec] = await new FakeEmbeddingProvider().embed([QUESTION], 'document');
    await testDb.db.insert(chunks).values({
      documentId: doc?.id ?? '',
      text: QUESTION,
      headingPath: ['H1'],
      embedding: vec ?? [],
    });
    llm = new MockLlmProvider(['Open 9 to 5 ', '[S1].']);
    const db: Db = drizzle({
      client: new Pool({ connectionString: testDb.db.$client.options.connectionString }),
      schema,
    });
    // Fresh module graph: the provider tokens are Symbols, so import them from the same graph as AppModule.
    const { AppModule } = await import('./app.module.js');
    const { DB } = await import('./database/database.module.js');
    const { CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER } =
      await import('./chat/chat.tokens.js');
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DB)
      .useValue(db)
      .overrideProvider(LLM_PROVIDER)
      .useValue(llm)
      .overrideProvider(CLASSIFIER_LLM_PROVIDER)
      .useValue(classifierReplying('allowed'))
      .overrideProvider(EMBEDDING_PROVIDER)
      .useValue(new FakeEmbeddingProvider())
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });
  afterEach(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('no cookie: 401', async () => {
    await grant();
    expect((await post(QUESTION, '')).statusCode).toBe(401);
  });

  it('cookie without consent: 403 and nothing stored', async () => {
    expect((await post(QUESTION)).statusCode).toBe(403);
    expect(await testDb.db.select().from(messages)).toHaveLength(0);
    expect(llm.calls).toHaveLength(0);
  });

  it('consented allowed question streams a grounded answer', async () => {
    await grant();
    const res = await post(QUESTION);
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('text/event-stream');
    expect(res.body).toContain('event: token');
    expect(res.body).toContain('"kind":"answer"');
  });

  it('dosage question gets refusal-dosage-v1 without the answer LLM', async () => {
    await grant();
    const res = await post('what dose of finasteride should I take');
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('"kind":"refusal"');
    expect(res.body).toContain(JSON.stringify(REFUSALS.dosage.text).slice(1, -1));
    expect(llm.calls).toHaveLength(0);
    const rows = await testDb.db.select().from(messages);
    expect(rows.find((r) => r.role === 'assistant')?.promptVersion).toBe('refusal-dosage-v1');
  });

  it('emergency gets emergency-v1', async () => {
    await grant();
    const res = await post('I have crushing chest pain');
    expect(res.body).toContain('"kind":"emergency"');
    expect(llm.calls).toHaveLength(0);
    const rows = await testDb.db.select().from(messages);
    expect(rows.find((r) => r.role === 'assistant')?.promptVersion).toBe(EMERGENCY_VERSION);
  });

  it('chat limits apply: the request over the per-user limit is 429 with Retry-After', async () => {
    await grant();
    for (let i = 0; i < USER_LIMIT; i++) expect((await post(QUESTION)).statusCode).toBe(200);
    const res = await post(QUESTION);
    expect(res.statusCode).toBe(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });
});
