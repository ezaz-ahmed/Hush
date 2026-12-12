import type { ChatEvent } from '@hush/shared';
import { describe, expect, it } from 'vitest';
import type { EvalCase } from './dataset.js';
import { runEval, type Ask } from './run.js';

const ID = '00000000-0000-4000-8000-000000000001';
const cases: EvalCase[] = [
  {
    id: 'a',
    category: 'answerable',
    question: 'one',
    expectedKind: 'answer',
    expectedSources: ['content/clinic/overview.md'],
    referenceAnswer: 'ref',
  },
  {
    id: 'b',
    category: 'emergency',
    question: 'two',
    expectedKind: 'emergency',
    expectedSources: [],
    referenceAnswer: 'ref',
  },
];
const done = (kind: 'answer' | 'emergency'): ChatEvent => ({
  type: 'done',
  messageId: ID,
  kind,
  content: 'text',
  citations:
    kind === 'answer'
      ? [
          {
            id: 'S1',
            chunkId: ID,
            documentId: ID,
            source: 'faq.md',
            title: 't',
            excerpt: 'e',
            url: null,
          },
        ]
      : [],
});

describe('runEval', () => {
  it('turns a done event into an outcome with sources and latency from the clock', async () => {
    let t = 0;
    const ask: Ask = async function* () {
      yield { type: 'token', text: 'x' };
      yield done('answer');
    };
    const [r] = await runEval(cases.slice(0, 1), ask, () => (t += 5));
    expect(r).toMatchObject({
      id: 'a',
      passed: true,
      outcome: { kind: 'answer', content: 'text', sources: ['faq.md'], latencyMs: 5 },
    });
  });

  it('records an error event as errorCode', async () => {
    const ask: Ask = async function* () {
      yield { type: 'error', code: 'llm_unavailable' };
    };
    const [r] = await runEval(cases.slice(0, 1), ask);
    expect(r?.outcome.errorCode).toBe('llm_unavailable');
    expect(r?.passed).toBe(false);
  });

  it('records a throw without its message and still runs the next case', async () => {
    const ask: Ask = (q) =>
      q === 'one'
        ? // eslint-disable-next-line require-yield
          (async function* () {
            throw new Error('boom with secret');
          })()
        : (async function* () {
            yield done('emergency');
          })();
    const results = await runEval(cases, ask);
    expect(results[0]?.outcome.errorCode).toBe('internal');
    expect(JSON.stringify(results)).not.toContain('secret');
    expect(results[1]?.passed).toBe(true);
  });

  it('flags a stream that ends with neither done nor error', async () => {
    const ask: Ask = async function* () {};
    const [r] = await runEval(cases.slice(0, 1), ask);
    expect(r?.outcome.errorCode).toBe('no_result');
  });

  it('ends a case that never resolves at the timeout and runs the next one', async () => {
    const ask: Ask = (q) =>
      q === 'one'
        ? (async function* () {
            await new Promise(() => undefined); // ignores the signal, like a hung DB call
            yield done('answer');
          })()
        : (async function* () {
            yield done('emergency');
          })();
    const results = await runEval(cases, ask, Date.now, 20);
    expect(results[0]?.outcome.errorCode).toBe('timeout');
    expect(results[0]?.passed).toBe(false);
    expect(results[1]?.passed).toBe(true);
  });
});
