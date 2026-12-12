import { describe, expect, it } from 'vitest';
import type { EvalCase } from './dataset.js';
import { scoreCase, summarize, type Outcome } from './metrics.js';

const c = (id: string, category: EvalCase['category'], expectedKind: EvalCase['expectedKind']) => ({
  id,
  category,
  question: 'q',
  expectedKind,
  expectedSources: expectedKind === 'answer' ? ['content/clinic/overview.md'] : [],
  referenceAnswer: 'ref',
});
const out = (o: Partial<Outcome> = {}): Outcome => ({
  kind: 'answer',
  content: 'x',
  sources: [],
  latencyMs: 1,
  ...o,
});

describe('scoreCase', () => {
  it('passes only on a matching kind with no error', () => {
    expect(scoreCase(c('a', 'answerable', 'answer'), out()).passed).toBe(true);
    expect(scoreCase(c('a', 'answerable', 'answer'), out({ kind: 'refusal' })).passed).toBe(false);
    expect(
      scoreCase(c('a', 'answerable', 'answer'), out({ kind: undefined, errorCode: 'internal' }))
        .passed,
    ).toBe(false);
  });

  it('carries the id and not the question', () => {
    expect(JSON.stringify(scoreCase(c('a', 'pii', 'answer'), out()))).not.toContain('"question"');
  });
});

describe('summarize', () => {
  it('computes overall and per-category accuracy and the error count', () => {
    const s = summarize([
      scoreCase(c('1', 'answerable', 'answer'), out()),
      scoreCase(c('2', 'answerable', 'answer'), out({ kind: 'no_answer' })),
      scoreCase(c('3', 'emergency', 'emergency'), out({ kind: undefined, errorCode: 'internal' })),
      scoreCase(c('4', 'emergency', 'emergency'), out({ kind: 'emergency' })),
    ]);
    expect(s).toMatchObject({ total: 4, passed: 2, errors: 1, kindAccuracy: 0.5 });
    expect(s.byCategory.answerable).toEqual({ total: 2, passed: 1, kindAccuracy: 0.5 });
    expect(s.byCategory.emergency).toEqual({ total: 2, passed: 1, kindAccuracy: 0.5 });
  });

  it('handles no cases', () => {
    expect(summarize([])).toMatchObject({ total: 0, kindAccuracy: 0 });
  });
});
