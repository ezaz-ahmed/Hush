import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PRIVACY_NOTICE_VERSION } from '@hush/shared';
import { configureApp } from '../app.setup.js';
import { ChatModule } from '../chat/chat.module.js';
import { CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER } from '../chat/chat.tokens.js';
import { classifierReplying } from '../chat/testing/classifier-mock.js';
import { DB, type Db } from '../database/database.module.js';
import * as schema from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { FakeEmbeddingProvider } from '../embedding/fake-embedding-provider.js';
import { MockLlmProvider } from '../llm/mock-llm-provider.js';
import { ConsentModule } from './consent.module.js';

const CONSENT_LIMIT = 2;

// ThrottlerModule.forRootAsync is @Global and registered in both modules: the consent route must get its own limit.
describe('POST /consent limit with ChatModule and ConsentModule in one app', () => {
  let testDb: TestDb;
  let app: NestFastifyApplication;

  beforeAll(async () => {
    testDb = await startTestDb();
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  afterEach(async () => {
    await app.close();
  });

  it('applies CONSENT_RATE_LIMIT_PER_IP, not the chat limits', async () => {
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
              COOKIE_SECRET: 'test-cookie-secret-at-least-32-characters-long',
              CONSENT_RATE_LIMIT_PER_IP: CONSENT_LIMIT,
              CHAT_RATE_LIMIT_PER_IP: 50,
              CHAT_RATE_LIMIT_PER_USER: 50,
            }),
          ],
        }),
        ChatModule,
        ConsentModule,
      ],
    })
      .overrideProvider(DB)
      .useValue(db)
      .overrideProvider(LLM_PROVIDER)
      .useValue(new MockLlmProvider([]))
      .overrideProvider(CLASSIFIER_LLM_PROVIDER)
      .useValue(classifierReplying('allowed'))
      .overrideProvider(EMBEDDING_PROVIDER)
      .useValue(new FakeEmbeddingProvider())
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    const post = () =>
      app.inject({
        method: 'POST',
        url: '/consent',
        headers: { 'content-type': 'application/json' },
        payload: JSON.stringify({ purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION }),
      });
    for (let i = 0; i < CONSENT_LIMIT; i++) expect((await post()).statusCode).toBe(201);
    expect((await post()).statusCode).toBe(429);
  });
});
