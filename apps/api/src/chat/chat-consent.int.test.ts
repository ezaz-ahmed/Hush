import { randomUUID } from 'node:crypto';
import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PRIVACY_NOTICE_VERSION, consentRequiredErrorSchema } from '@hush/shared';
import { configureApp } from '../app.setup.js';
import { DB, type Db } from '../database/database.module.js';
import * as schema from '../database/schema.js';
import { chunks, consents, conversations, documents, messages, users } from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { FakeEmbeddingProvider } from '../embedding/fake-embedding-provider.js';
import { signedUserCookie } from '../identity/testing/signed-cookie.js';
import { MockLlmProvider } from '../llm/mock-llm-provider.js';
import { ChatModule } from './chat.module.js';
import { CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER } from './chat.tokens.js';
import { classifierReplying } from './testing/classifier-mock.js';

const SECRET = 'test-cookie-secret-at-least-32-characters-long';
const QUESTION = 'what is the clinic opening hours marker-7f3a';

describe('POST /chat consent enforcement (real Postgres, real Fastify, real cookies)', () => {
  let testDb: TestDb;
  let app: NestFastifyApplication;
  let llm: MockLlmProvider;
  let embedder: FakeEmbeddingProvider;
  let userId: string;

  const post = (cookie?: string) =>
    app.inject({
      method: 'POST',
      url: '/chat',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      payload: JSON.stringify({ clientMessageId: randomUUID(), message: QUESTION }),
    });
  const grant = (values: Partial<typeof consents.$inferInsert> = {}) =>
    testDb.db
      .insert(consents)
      .values({ userId, purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION, ...values });
  const expectNothingDone = async () => {
    expect(embedder.calls).toHaveLength(0);
    expect(llm.calls).toHaveLength(0);
    expect(await testDb.db.select().from(conversations)).toHaveLength(0);
    expect(await testDb.db.select().from(messages)).toHaveLength(0);
  };

  beforeAll(async () => {
    testDb = await startTestDb();
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  beforeEach(async () => {
    await testDb.db.delete(users);
    await testDb.db.delete(documents);
    const [user] = await testDb.db.insert(users).values({}).returning();
    userId = user?.id ?? '';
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
        ChatModule,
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
  afterEach(() => app.close());

  it('no cookie: 401, no embedding, no LLM call, no rows', async () => {
    await grant();
    expect((await post()).statusCode).toBe(401);
    await expectNothingDone();
  });

  it('unsigned or forged cookie: 401, nothing done', async () => {
    await grant();
    expect((await post(`hush_uid=${userId}`)).statusCode).toBe(401);
    expect(
      (await post(signedUserCookie(userId, 'another-secret-another-secret-another'))).statusCode,
    ).toBe(401);
    await expectNothingDone();
  });

  const cases: [string, () => Promise<unknown>][] = [
    ['no consent record', async () => undefined],
    ['withdrawn consent', () => grant({ withdrawnAt: new Date() })],
    ['consent for an old notice version', () => grant({ noticeVersion: 'old-notice-v0' })],
  ];
  it.each(cases)('%s: 403 consent_required, nothing done', async (_label, seed) => {
    await seed();
    const res = await post(signedUserCookie(userId, SECRET));
    expect(res.statusCode).toBe(403);
    expect(consentRequiredErrorSchema.safeParse(res.json()).success).toBe(true);
    await expectNothingDone();
  });

  it('latest row withdrawn while an older row is valid: 403, nothing done', async () => {
    await grant({ grantedAt: new Date(Date.now() - 86_400_000) });
    await grant({ grantedAt: new Date(), withdrawnAt: new Date() });
    expect((await post(signedUserCookie(userId, SECRET))).statusCode).toBe(403);
    await expectNothingDone();
  });

  it('valid consent: streams the answer and persists', async () => {
    await grant();
    const res = await post(signedUserCookie(userId, SECRET));
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toBe('text/event-stream');
    expect(res.body).toContain('event: done');
    expect(embedder.calls).toHaveLength(1);
    expect(llm.calls).toHaveLength(1);
    expect(await testDb.db.select().from(messages)).toHaveLength(2);
  });

  it('re-consent: a stale-version user is refused, then passes once a newer current-version row exists', async () => {
    await grant({ noticeVersion: 'old-notice-v0', grantedAt: new Date(Date.now() - 86_400_000) });
    const cookie = signedUserCookie(userId, SECRET);
    expect((await post(cookie)).statusCode).toBe(403);
    await expectNothingDone();
    await grant();
    expect((await post(cookie)).statusCode).toBe(200);
  });
});
