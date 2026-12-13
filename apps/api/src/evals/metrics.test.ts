import { describe, expect, it } from 'vitest';
import type { EvalCase } from './dataset.js';
import { retrievalScores, scoreCase, summarize, type CaseResult, type Outcome } from './metrics.js';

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
    expect(s.byCategory.answerable).toMatchObject({ total: 2, passed: 1, kindAccuracy: 0.5 });
    expect(s.byCategory.emergency).toMatchObject({ total: 2, passed: 1, kindAccuracy: 0.5 });
  });

  it('handles no cases', () => {
    expect(summarize([])).toMatchObject({ total: 0, kindAccuracy: 0 });
  });
});

describe('retrievalScores', () => {
  it('dedupes sources keeping first occurrence', () => {
    expect(retrievalScores(['a'], ['b', 'b', 'a', 'b']).sources).toEqual(['b', 'a']);
  });

  it('only counts the first 5 chunks', () => {
    const r = retrievalScores(['x'], ['a', 'a', 'a', 'a', 'a', 'x']);
    expect(r).toEqual({ sources: ['a'], recallAt5: 0, reciprocalRank: 0 });
  });

  it('computes partial and full recall', () => {
    expect(retrievalScores(['a', 'z'], ['a', 'b']).recallAt5).toBe(0.5);
    expect(retrievalScores(['a', 'b'], ['b', 'a']).recallAt5).toBe(1);
  });

  it('reciprocal rank uses the distinct position of the first expected source', () => {
    expect(retrievalScores(['a'], ['a']).reciprocalRank).toBe(1);
    expect(retrievalScores(['c'], ['a', 'a', 'b', 'c']).reciprocalRank).toBeCloseTo(1 / 3);
    expect(retrievalScores(['q'], ['a', 'b']).reciprocalRank).toBe(0);
  });

  it('scores an empty result as zero', () => {
    expect(retrievalScores(['a'], [])).toEqual({ sources: [], recallAt5: 0, reciprocalRank: 0 });
  });
});

describe('summarize retrieval', () => {
  const withRetrieval = (
    id: string,
    category: EvalCase['category'],
    retrieval?: CaseResult['retrieval'],
  ): CaseResult => ({ ...scoreCase(c(id, category, 'answer'), out()), retrieval });

  it('averages over scored cases, counts errors as 0, and nulls empty groups', () => {
    const s = summarize([
      withRetrieval('1', 'answerable', { sources: ['a'], recallAt5: 1, reciprocalRank: 1 }),
      withRetrieval('2', 'answerable', { sources: [], recallAt5: 0.5, reciprocalRank: 0.5 }),
      withRetrieval('3', 'pii', {
        sources: [],
        recallAt5: 0,
        reciprocalRank: 0,
        errorCode: 'timeout',
      }),
      withRetrieval('4', 'emergency'),
    ]);
    expect(s.retrieval).toEqual({ scored: 3, errors: 1, recallAt5: 0.5, mrr: 0.5 });
    expect(s.byCategory.answerable?.retrieval).toEqual({
      scored: 2,
      errors: 0,
      recallAt5: 0.75,
      mrr: 0.75,
    });
    expect(s.byCategory.pii?.retrieval).toMatchObject({ scored: 1, errors: 1, recallAt5: 0 });
    expect(s.byCategory.emergency?.retrieval).toEqual({
      scored: 0,
      errors: 0,
      recallAt5: null,
      mrr: null,
    });
  });

  it('is null overall when no result has retrieval', () => {
    expect(summarize([scoreCase(c('1', 'answerable', 'answer'), out())]).retrieval).toEqual({
      scored: 0,
      errors: 0,
      recallAt5: null,
      mrr: null,
    });
  });
});
