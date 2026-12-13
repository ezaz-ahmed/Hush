import type { ChatAnswerKind } from '@hush/shared';
import type { EvalCase } from './dataset.js';

export interface Outcome {
  kind?: ChatAnswerKind; // absent when the run ended in an error
  content: string;
  sources: string[]; // cited document sources
  errorCode?: string;
  latencyMs: number;
}

/** Carries the case id, never the question. */
export interface CaseResult {
  id: string;
  category: EvalCase['category'];
  expectedKind: ChatAnswerKind;
  outcome: Outcome;
  passed: boolean;
  retrieval?: RetrievalResult;
}

/** Source-level retrieval score for one case; absent unless the case has expected sources. */
export interface RetrievalResult {
  sources: string[]; // deduped ranked source paths
  recallAt5: number;
  reciprocalRank: number;
  errorCode?: string;
}

export interface RetrievalSummary {
  scored: number;
  errors: number;
  recallAt5: number | null; // null when nothing was scored
  mrr: number | null;
}

/** The "5" in recall@5: chunks considered, independent of DEFAULT_TOP_K. */
export const RETRIEVAL_K = 5;

export interface Summary {
  total: number;
  passed: number;
  errors: number;
  kindAccuracy: number; // 0 when there are no cases
  retrieval: RetrievalSummary;
  byCategory: Record<
    string,
    { total: number; passed: number; kindAccuracy: number; retrieval: RetrievalSummary }
  >;
}

const ratio = (n: number, d: number) => (d === 0 ? 0 : n / d);

/** Scores the first RETRIEVAL_K chunks' sources (deduped, first occurrence order) against expected. */
export function retrievalScores(
  expected: string[],
  chunkSources: string[],
): Pick<RetrievalResult, 'sources' | 'recallAt5' | 'reciprocalRank'> {
  const sources = [...new Set(chunkSources.slice(0, RETRIEVAL_K))];
  const hits = expected.filter((e) => sources.includes(e)).length;
  const first = sources.findIndex((s) => expected.includes(s));
  return {
    sources,
    recallAt5: ratio(hits, expected.length),
    reciprocalRank: first === -1 ? 0 : 1 / (first + 1),
  };
}

function summarizeRetrieval(results: CaseResult[]): RetrievalSummary {
  const rs = results.flatMap((r) => (r.retrieval ? [r.retrieval] : []));
  const mean = (f: (r: RetrievalResult) => number) =>
    rs.length === 0 ? null : rs.reduce((a, r) => a + f(r), 0) / rs.length;
  return {
    scored: rs.length,
    errors: rs.filter((r) => r.errorCode !== undefined).length,
    recallAt5: mean((r) => r.recallAt5),
    mrr: mean((r) => r.reciprocalRank),
  };
}

export function scoreCase(c: EvalCase, outcome: Outcome): CaseResult {
  return {
    id: c.id,
    category: c.category,
    expectedKind: c.expectedKind,
    outcome,
    passed: outcome.errorCode === undefined && outcome.kind === c.expectedKind,
  };
}

export function summarize(results: CaseResult[]): Summary {
  const byCategory: Summary['byCategory'] = {};
  for (const r of results) {
    const b = (byCategory[r.category] ??= {
      total: 0,
      passed: 0,
      kindAccuracy: 0,
      retrieval: summarizeRetrieval([]),
    });
    b.total++;
    if (r.passed) b.passed++;
  }
  for (const [cat, b] of Object.entries(byCategory)) {
    b.kindAccuracy = ratio(b.passed, b.total);
    b.retrieval = summarizeRetrieval(results.filter((r) => r.category === cat));
  }
  const passed = results.filter((r) => r.passed).length;
  return {
    total: results.length,
    passed,
    errors: results.filter((r) => r.outcome.errorCode !== undefined).length,
    kindAccuracy: ratio(passed, results.length),
    retrieval: summarizeRetrieval(results),
    byCategory,
  };
}
