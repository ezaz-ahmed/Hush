import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ChatEvent } from '@hush/shared';
import { classifierReplying } from '../chat/testing/classifier-mock.js';
import { expectNoPii, PII_MESSAGE } from '../chat/testing/pii-fixtures.js';
import { chunks, conversations, documents, messages, users } from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import type { EmbeddingProvider } from '../embedding/embedding-provider.js';
import { redact } from '../redaction/redact.js';
import { FakeEmbeddingProvider } from '../embedding/fake-embedding-provider.js';
import { MockLlmProvider } from '../llm/mock-llm-provider.js';
import { withEvalPipeline } from './pipeline.js';
import { runEval } from './run.js';

describe('withEvalPipeline (real Postgres)', () => {
  let testDb: TestDb;
  beforeAll(async () => {
    testDb = await startTestDb();
  });
  afterAll(async () => {
    await testDb?.stop();
  });

  const counts = async () => [
    (await testDb.db.select().from(users)).length,
    (await testDb.db.select().from(conversations)).length,
    (await testDb.db.select().from(messages)).length,
  ];

  it('runs a case, never gives providers raw PII, and leaves no rows behind', async () => {
    // FakeEmbeddingProvider only passes the retrieval threshold when chunk text equals the query,
    // so seed a chunk holding the redacted question to make the answer path run.
    const redacted = redact(PII_MESSAGE).text;
    const embedder = new FakeEmbeddingProvider();
    const [doc] = await testDb.db
      .insert(documents)
      .values({
        source: 'faq.md',
        title: 'FAQ',
        license: 'LicenseRef-Hush-Original',
        contentHash: 'h',
      })
      .returning();
    const [vec] = await embedder.embed([redacted], 'document');
    await testDb.db.insert(chunks).values({
      documentId: doc?.id ?? '',
      text: redacted,
      headingPath: ['H1'],
      embedding: vec ?? [],
    });

    const llm = new MockLlmProvider(['Mock answer [S1].']);
    const classifier = classifierReplying('allowed');
    const embedded: string[][] = [];
    const spy: EmbeddingProvider = {
      embed: (t, k) => (embedded.push(t), embedder.embed(t, k)),
    };

    const results = await withEvalPipeline(
      testDb.db,
      llm,
      spy,
      async (ask, retrieveSources) => {
        const events: ChatEvent[] = [];
        for await (const e of ask(PII_MESSAGE, new AbortController().signal)) events.push(e);
        expect(events.map((e) => e.type)).toContain('meta');
        expect(events.at(-1)?.type).toBe('done');
        expect(await counts()).toEqual([1, 1, 2]); // data exists while running
        return runEval(
          [
            {
              id: 'p',
              category: 'pii',
              question: PII_MESSAGE,
              expectedKind: 'answer',
              expectedSources: ['content/clinic/overview.md'],
              referenceAnswer: 'ref',
            },
          ],
          ask,
          { retrieveSources },
        );
      },
      classifier,
    );

    expect(llm.calls.length).toBeGreaterThan(0); // the answer LLM really ran
    expect(embedded.length).toBeGreaterThan(0);
    expect(results[0]?.passed).toBe(true);
    expect(results[0]?.retrieval).toEqual({ sources: ['faq.md'], recallAt5: 0, reciprocalRank: 0 });
    expectNoPii([llm.calls, classifier.calls, embedded]);
    expect(await counts()).toEqual([0, 0, 0]);
  });

  it('removes the eval user when fn throws', async () => {
    await expect(
      withEvalPipeline(
        testDb.db,
        new MockLlmProvider(),
        new FakeEmbeddingProvider(),
        async (ask) => {
          for await (const e of ask('hello there', new AbortController().signal)) void e;
          throw new Error('midway');
        },
        classifierReplying('allowed'),
      ),
    ).rejects.toThrow('midway');
    expect(await counts()).toEqual([0, 0, 0]);
  });
});
