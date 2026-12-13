import type { ChatEvent } from '@hush/shared';
import { describe, expect, it, vi } from 'vitest';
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
    const [r] = await runEval(cases.slice(0, 1), ask, { now: () => (t += 5) });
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
    const results = await runEval(cases, ask, { timeoutMs: 20 });
    expect(results[0]?.outcome.errorCode).toBe('timeout');
    expect(results[0]?.passed).toBe(false);
    expect(results[1]?.passed).toBe(true);
  });

  it('sleeps delayMs between cases, not before the first or after the last', async () => {
    const log: string[] = [];
    const ask: Ask = async function* (question) {
      log.push(`ask ${question}`);
      yield done('emergency');
    };
    const sleep = (ms: number) => {
      log.push(`sleep ${ms}`);
      return Promise.resolve();
    };
    await runEval([...cases, ...cases], ask, { delayMs: 50, sleep });
    expect(log).toEqual([
      'ask one',
      'sleep 50',
      'ask two',
      'sleep 50',
      'ask one',
      'sleep 50',
      'ask two',
    ]);
  });

  it('does not sleep when delayMs is 0', async () => {
    const sleep = vi.fn(() => Promise.resolve());
    const ask: Ask = async function* () {
      yield done('emergency');
    };
    await runEval(cases, ask, { sleep });
    expect(sleep).not.toHaveBeenCalled();
  });

  describe('retrieval', () => {
    const emergencyAsk: Ask = async function* () {
      yield done('emergency');
    };
    const ok = (id: string) => async () => [id];

    it('calls retrieveSources only for cases with expected sources, with the question', async () => {
      const asked: string[] = [];
      const results = await runEval(cases, emergencyAsk, {
        retrieveSources: async (q) => (asked.push(q), ['content/clinic/overview.md']),
      });
      expect(asked).toEqual(['one']);
      expect(results[0]?.retrieval).toEqual({
        sources: ['content/clinic/overview.md'],
        recallAt5: 1,
        reciprocalRank: 1,
      });
      expect(results[1]?.retrieval).toBeUndefined();
    });

    it('scores retrieval even when the chat errored', async () => {
      const ask: Ask = async function* () {
        yield { type: 'error', code: 'llm_unavailable' };
      };
      const [r] = await runEval(cases.slice(0, 1), ask, { retrieveSources: ok('x') });
      expect(r?.outcome.errorCode).toBe('llm_unavailable');
      expect(r?.retrieval).toMatchObject({ recallAt5: 0, reciprocalRank: 0 });
    });

    it('records a retrieval throw as internal without its message and continues', async () => {
      const results = await runEval(cases, emergencyAsk, {
        retrieveSources: async () => {
          throw new Error('embedding secret');
        },
      });
      expect(results[0]?.retrieval).toEqual({
        sources: [],
        recallAt5: 0,
        reciprocalRank: 0,
        errorCode: 'internal',
      });
      expect(JSON.stringify(results)).not.toContain('secret');
      expect(results[1]?.passed).toBe(true);
    });

    it('records a hung retrieval as timeout', async () => {
      const [r] = await runEval(cases.slice(0, 1), emergencyAsk, {
        retrieveSources: () => new Promise(() => undefined),
        timeoutMs: 20,
      });
      expect(r?.retrieval?.errorCode).toBe('timeout');
    });

    it('adds no retrieval field without retrieveSources', async () => {
      const [r] = await runEval(cases.slice(0, 1), emergencyAsk);
      expect(r).not.toHaveProperty('retrieval');
    });
  });
});
