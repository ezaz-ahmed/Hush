# Spec: Eval harness and folder structure (#63)

## Objective

`pnpm eval` runs every case in `evals/datasets/*.jsonl` through the real chat pipeline (`ChatService.handle` with Anthropic, Voyage and the Postgres in `DATABASE_URL`), scores each case, prints a summary and writes a results file. This ticket is the harness only: a seed dataset of about 5 cases proves it end to end. Golden set v1 (#64), recall@k/MRR (#65), LLM judge (#66), safety rates (#68), results history and chart (#72) and the CI gate (#71) build on it.

## Acceptance criteria

1. Root `pnpm eval` runs `pnpm --filter @hush/api eval`, which runs `tsx src/evals/run-eval.ts` (same wiring as `pnpm ingest`).
2. `evals/datasets/seed.jsonl`: about 5 cases, one per expected kind at least (answerable FAQ, emergency, dosage refusal, off-topic, one with fake PII). Each line is a zod-validated case: `id` (unique across files), `category` (#64's list: `answerable`, `should-refuse`, `emergency`, `out-of-scope`, `no-answer`, `pii`, `injection`), `question`, `expectedKind` (`ChatAnswerKind` from `@hush/shared`). Strict schema; #64 extends it with expected sources and reference answers. An invalid line or duplicate id fails the run before any API call, naming the file and line (not the content).
3. Each case runs through `ChatService.handle` with its raw question. The outcome records `kind`, `content`, cited `source`s, error code (if an `error` event came instead of `done`), and latency. A case passes when there is no error and `kind === expectedKind`.
4. Metric for this ticket: kind accuracy, overall and per category, plus error count. Printed as a table and written to `evals/results/latest.json` (with run start time, model, dataset files). Per-case results carry `id`, not the question text.
5. Exit code 0 when the run completes, whatever the scores (thresholds are #71); 1 on a harness failure (env, DB, dataset), printing a filtered message only (like `ingestErrorMessage`).
6. Refuses to run when `NODE_ENV=production`, before opening a pool.
7. The eval user and its conversations/messages are removed at the end, also when the run fails midway.
8. Unit tests (mock LLM, fake embeddings, no network, no DB) cover dataset parsing, scoring and the runner loop. One `*.int.test.ts` runs the real wiring on Testcontainers with `MockLlmProvider` and `FakeEmbeddingProvider` and proves cleanup and that the providers never see raw PII. `pnpm lint && pnpm typecheck && pnpm test` pass.

## Design decisions

- **Custom TypeScript runner, not promptfoo.** The pipeline is a Nest service with an async generator of typed `ChatEvent`s and a DB. promptfoo would need a custom provider wrapping exactly the code below anyway, plus a large dependency tree and its own YAML/assertion model on top of zod and Vitest. The runner is about 150 lines with no new dependencies (`tsx`, `zod`, `drizzle`, the providers are all installed). Revisit if #66/#67 want promptfoo's judge UI.
- **Code in `apps/api/src/evals/`, data in root `evals/`.** The runner imports `ChatService`, providers, schema and `validateEnv`; `@hush/api` is an app, not a library, so a separate `evals` workspace would need to reach into its source. `evals/` stays plain data: `datasets/` and `results/`. Metric code lives in `apps/api/src/evals/metrics.ts`; #65/#66/#68 add their metrics next to it. The dataset schema stays in the API (only the runner reads it), not `@hush/shared`.
- **"Real pipeline" = `ChatService.handle`, not HTTP.** Constructed directly as in `chat.service.int.test.ts`, with `AnthropicLlmProvider` (answer and classifier, like `ChatModule`) and `VoyageEmbeddingProvider`. This runs redaction, guardrails, retrieval, the answer prompt and the citation check exactly as production. Identity, consent and rate limits are HTTP guards and are not exercised; nothing is bypassed in the API, the runner is an offline CLI with direct DB access. The runner passes the raw question only to `handle()`, never to a provider or `retrieve()`, so redaction stays the single choke point (rule 1). The int test asserts it with the PII fixtures.
- **DB.** Uses `DATABASE_URL` from `apps/api/.env`, like `pnpm ingest`; run `pnpm ingest` first (answerable cases need the KB, injection cases need `content/fixtures/`). Per run it inserts one `users` row and one conversation per case, and deletes the user in `finally` (FK cascade removes conversations and messages). That delete is direct, not `deleteUserData`: the eval user is synthetic, so no deletion request or audit entry. Audit logs are untouched.
- **Sequential, per-case timeout.** Cases run one at a time with `AbortSignal.timeout(60_000)` each (`shortcut:` comment: add concurrency when the golden set makes runs slow).
- **Results file.** `evals/results/latest.json`, overwritten each run, gitignored; `evals/results/.gitkeep` keeps the folder. Committed history (`history.jsonl` with commit and prompt version) is #72. Datasets are synthetic, so storing answer text for error analysis (#69) carries no patient data; the PII case's answer is built from redacted text.
- **Testability.** `runEval(cases, ask)` takes `ask: (question, signal) => AsyncIterable<ChatEvent>`; unit tests pass a stub, `run-eval.ts` passes a closure over a real `ChatService`. Parsing and scoring are pure functions.
- **Env.** No new vars: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `VOYAGE_API_KEY` (missing keys fail with a clear message, like ingest), plus `COOKIE_SECRET` because `validateEnv` requires it. `.env.example` gets a one-line note that `pnpm eval` uses these and costs real API calls.

## Out of scope

Golden set content beyond the seed (#64), retrieval metrics (#65), judge (#66, #67), refusal/PII/injection rates (#68), committed history and chart (#72), CI (#71), multi-turn cases, CLI flags to pick a dataset.

## Open questions

- May evals write to the Neon dev DB? Default here: whatever `DATABASE_URL` points to (as `pnpm ingest`), with production refused and cleanup in `finally`. Alternative: require a local `docker compose` DB.
