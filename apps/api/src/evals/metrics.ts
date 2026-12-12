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
}

export interface Summary {
  total: number;
  passed: number;
  errors: number;
  kindAccuracy: number; // 0 when there are no cases
  byCategory: Record<string, { total: number; passed: number; kindAccuracy: number }>;
}

const ratio = (n: number, d: number) => (d === 0 ? 0 : n / d);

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
    const b = (byCategory[r.category] ??= { total: 0, passed: 0, kindAccuracy: 0 });
    b.total++;
    if (r.passed) b.passed++;
  }
  for (const b of Object.values(byCategory)) b.kindAccuracy = ratio(b.passed, b.total);
  const passed = results.filter((r) => r.passed).length;
  return {
    total: results.length,
    passed,
    errors: results.filter((r) => r.outcome.errorCode !== undefined).length,
    kindAccuracy: ratio(passed, results.length),
    byCategory,
  };
}
