import type { ChatEvent } from '@hush/shared';
import type { EvalCase } from './dataset.js';
import {
  retrievalScores,
  scoreCase,
  type CaseResult,
  type Outcome,
  type RetrievalResult,
} from './metrics.js';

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

/** Same timeout race as `collect`: retrieve/embed/DB ignore the signal. */
async function retrieveCase(
  retrieveSources: (question: string) => Promise<string[]>,
  c: EvalCase,
  timeoutMs: number,
): Promise<RetrievalResult> {
  const failed = (errorCode: string): RetrievalResult => ({
    sources: [],
    recallAt5: 0,
    reciprocalRank: 0,
    errorCode,
  });
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs);
  });
  const work = retrieveSources(c.question);
  work.catch(() => undefined); // a late failure after the timeout must not be unhandled
  try {
    const r = await Promise.race([work, timeout]);
    return r === 'timeout' ? failed('timeout') : retrievalScores(c.expectedSources, r);
  } catch {
    return failed('internal'); // message dropped: it could echo content
  } finally {
    clearTimeout(timer);
  }
}

export interface RunOptions {
  /** Ranked chunk sources for a question; only called for cases with expectedSources. */
  retrieveSources?: (question: string) => Promise<string[]>;
  now?: () => number;
  timeoutMs?: number;
  /** Pause between cases, to stay under provider rate limits (e.g. Voyage's 3 RPM free tier). */
  delayMs?: number;
  sleep?: (ms: number) => Promise<void>;
}

/** Runs cases one at a time; a failing case is recorded and the run continues. */
export async function runEval(
  cases: EvalCase[],
  ask: Ask,
  {
    retrieveSources,
    now = Date.now,
    timeoutMs = CASE_TIMEOUT_MS,
    delayMs = 0,
    sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  }: RunOptions = {},
): Promise<CaseResult[]> {
  const results: CaseResult[] = [];
  for (const c of cases) {
    if (delayMs > 0 && results.length > 0) await sleep(delayMs);
    const result = scoreCase(c, await collect(ask, c.question, now, timeoutMs));
    if (retrieveSources && c.expectedSources.length > 0)
      result.retrieval = await retrieveCase(retrieveSources, c, timeoutMs);
    results.push(result);
  }
  return results;
}
