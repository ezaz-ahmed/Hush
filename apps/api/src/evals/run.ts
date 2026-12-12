import type { ChatEvent } from '@hush/shared';
import type { EvalCase } from './dataset.js';
import { scoreCase, type CaseResult, type Outcome } from './metrics.js';

export type Ask = (question: string, signal: AbortSignal) => AsyncIterable<ChatEvent>;

// shortcut: sequential with a fixed timeout, add concurrency when the golden set makes runs slow.
export const CASE_TIMEOUT_MS = 60_000;

async function collect(
  ask: Ask,
  question: string,
  now: () => number,
  timeoutMs: number,
): Promise<Outcome> {
  const start = now();
  const outcome: Outcome = { content: '', sources: [], latencyMs: 0 };
  const signal = AbortSignal.timeout(timeoutMs);
  // retrieve/embed/DB ignore the signal, so race the iteration against it to really end the case.
  const aborted = new Promise<'timeout'>((resolve) =>
    signal.addEventListener('abort', () => resolve('timeout'), { once: true }),
  );
  const consume = async () => {
    for await (const e of ask(question, signal)) {
      if (e.type === 'done') {
        outcome.kind = e.kind;
        outcome.content = e.content;
        outcome.sources = e.citations.map((c) => c.source);
      } else if (e.type === 'error') outcome.errorCode = e.code;
    }
  };
  const work = consume().then(() => 'finished' as const);
  work.catch(() => undefined); // a late failure after the timeout must not be unhandled
  try {
    await Promise.race([work, aborted]);
    if (signal.aborted && !outcome.kind) outcome.errorCode = 'timeout';
    // handle() returns silently on abort: neither done nor error.
    else if (!outcome.kind && !outcome.errorCode) outcome.errorCode = 'no_result';
  } catch {
    outcome.errorCode = 'internal'; // message dropped: it could echo content
  }
  outcome.latencyMs = now() - start;
  return outcome;
}

/** Runs cases one at a time; a failing case is recorded and the run continues. */
export async function runEval(
  cases: EvalCase[],
  ask: Ask,
  now: () => number = Date.now,
  timeoutMs: number = CASE_TIMEOUT_MS,
): Promise<CaseResult[]> {
  const results: CaseResult[] = [];
  for (const c of cases) results.push(scoreCase(c, await collect(ask, c.question, now, timeoutMs)));
  return results;
}
