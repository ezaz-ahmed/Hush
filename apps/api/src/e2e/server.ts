import 'reflect-metadata';
import { fileURLToPath } from 'node:url';
import { ConfigService } from '@nestjs/config';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { createFastifyAdapter, configureApp } from '../app.setup.js';
import { classifierReplying } from '../chat/testing/classifier-mock.js';
import { validateEnv, type Env } from '../config/env.js';
import { startTestDb } from '../database/testing/test-db.js';
import { FakeEmbeddingProvider } from '../embedding/fake-embedding-provider.js';
import { ingest } from '../ingestion/ingest.js';
import { MockLlmProvider } from '../llm/mock-llm-provider.js';
import { refuseProduction } from './refuse-production.js';

// Test-only entry for Playwright: the real app with mock providers over a throwaway pgvector container. Never in dist/.
refuseProduction(process.env); // before anything is opened

const testDb = await startTestDb();
let app: NestFastifyApplication | undefined;
const shutdown = async () => {
  try {
    await app?.close();
  } finally {
    await testDb.stop();
  }
};
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => void shutdown().finally(() => process.exit(0)));
}

try {
  // Real content with the fake embedder, fixtures excluded like production; same repoRoot depth as run-ingest.ts.
  await ingest(
    testDb.db,
    fileURLToPath(new URL('../../../../', import.meta.url)),
    new FakeEmbeddingProvider(),
    { excludeFixtures: true },
  );
  process.env.DATABASE_URL = testDb.url; // before AppModule loads its ConfigModule
  const { AppModule } = await import('../app.module.js');
  const { CLASSIFIER_LLM_PROVIDER, EMBEDDING_PROVIDER, LLM_PROVIDER } =
    await import('../chat/chat.tokens.js');
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(LLM_PROVIDER)
    .useValue(
      new MockLlmProvider(['A first consultation ', 'is priced in the pricing FAQ ', '[S1].']),
    )
    .overrideProvider(CLASSIFIER_LLM_PROVIDER)
    .useValue(classifierReplying('allowed'))
    .overrideProvider(EMBEDDING_PROVIDER)
    .useValue(new FakeEmbeddingProvider())
    .compile();
  app = moduleRef.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter(validateEnv(process.env)),
  );
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  // A developer's apps/api/.env must never point the e2e server at a real database.
  if (config.get('DATABASE_URL', { infer: true }) !== testDb.url) {
    throw new Error('e2e server: DATABASE_URL is not the test container');
  }
  await configureApp(app);
  await app.listen(config.get('PORT', { infer: true }), 'localhost');
} catch (err) {
  console.error(err);
  await shutdown();
  process.exit(1);
}
