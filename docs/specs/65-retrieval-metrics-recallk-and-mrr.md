# Spec: Retrieval metrics, recall@5 and MRR (#65)

## Objective

`pnpm eval` today scores only the response kind. Add retrieval quality: for every case with expected sources, how many of them retrieval finds in the top 5 (recall@5) and how high the first one ranks (MRR), per category and overall. These numbers are the baseline for tuning `DEFAULT_MIN_SCORE` and for #70 (hybrid vs vector). Not high-risk: no change to redaction, guardrails, prompts, consent, audit, ChatService or the chat contract.

## Acceptance criteria

1. Pure functions in `apps/api/src/evals/metrics.ts`, unit-tested: given expected sources and the ranked chunk sources from `retrieve()`, return `recallAt5` and `reciprocalRank` (definitions below).
2. The eval pipeline gets retrieval per case by calling `retrieve()` directly: question through `redact()` first (rule 1), then `retrieve(db, embedder, redactedText)` with no options, exactly as `ChatService.handle` calls it (both get the `DEFAULT_*` values from `retrieve.ts`; no duplicated literals).
3. Only cases with non-empty `expectedSources` are retrieved and scored (46 of 100 in golden-v1: answerable 35, pii 8, injection 3). Other cases make no retrieval call.
4. Retrieval runs regardless of the case's kind outcome (a refused or errored chat still gets a retrieval score).
5. A retrieval failure (throw or timeout) is recorded on that case (`retrieval.errorCode`: `timeout` or `internal`, error message dropped) and the run continues. It scores 0 for both metrics and is counted in `errors`, like a kind error counts as not passed.
6. `CaseResult` gains optional `retrieval: { sources: string[]; recallAt5: number; reciprocalRank: number; errorCode?: string }`; `sources` is the deduped ranked source paths. No question text.
7. `Summary` gains `retrieval: { scored, errors, recallAt5, mrr }` overall and the same per `byCategory` entry; `recallAt5`/`mrr` are the mean over scored cases, `null` when `scored` is 0.
8. Both land in `evals/results/latest.json` (it already writes `summary` and `results`) and in the CLI output: per-category table gets `scored`, `recall@5`, `MRR` columns (`-` when null) plus an overall line.
9. The integration test proves the embedding provider never receives raw PII on the retrieval path too.
10. `pnpm lint && pnpm typecheck && pnpm test` pass; `pnpm test:int` passes for the pipeline test.

## Design decisions

- **Metric definitions (source level).** Take the first 5 chunks `retrieve()` returns (topK 5 is the default, so this is exactly what the answer LLM sees), map to `source`, dedupe keeping first-occurrence order. recall@5 = |expected ∩ distinct| / |expected|; reciprocal rank = 1 / (1-based position of the first expected source in the distinct list), 0 if none. MRR = mean reciprocal rank. "Top 5" is 5 chunks, not 5 distinct sources: 5 chunks may cover fewer than 5 documents, and that is the honest measure of what the answer sees. The function slices to 5 itself, so the label stays true if `DEFAULT_TOP_K` changes later.
- **Chunks below `minScore` count as not retrieved.** An empty result scores 0 recall and 0 RR; that is the signal for threshold tuning.
- **Why not cited sources:** `done.citations` is empty unless kind is `answer`, and ChatService keeps retrieved chunks local. Calling `retrieve()` beside `handle()` keeps the chat contract unchanged at the cost of one extra embedding call per scored case.
- **Wiring:** `withEvalPipeline` also builds `retrieveSources(question) => Promise<string[]>` (redact, retrieve, map to source) and passes it to `fn`; `runEval` takes it in an options object `{ retrieveSources?, now?, timeoutMs? }`, with the same `CASE_TIMEOUT_MS` race as `collect`. Without `retrieveSources`, no case gets a `retrieval` field (existing unit tests keep working).

## Out of scope / follow-up

- Tuning `DEFAULT_MIN_SCORE` (still the #65 placeholder): a separate change with before/after `pnpm eval` numbers; update its comment there.
- Hybrid vs vector comparison (#70), chunk-level metrics, results history.
