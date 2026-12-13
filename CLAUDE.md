# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

[SPEC.md](SPEC.md) holds the spec for the **current ticket**. For anything ticket-specific, SPEC.md wins over this file; flag the conflict.

- **Starting a new spec:** first retire the current one with `git mv SPEC.md docs/specs/<branch-name>.md` (branches are `<issue>-<slug>`, e.g. `docs/specs/2-scaffold-nextjs-web-app.md`), then write the new `SPEC.md`.
- `tasks/` (`plan.md`, `todo.md`) is local working state and is gitignored. Never commit it.

## What Hush is

A privacy-first RAG assistant answering patient FAQs for a fictional telehealth clinic (hair loss, weight, sexual health). It answers only from a curated knowledge base, cites sources, refuses diagnosis and dosing, and redirects emergencies. It is a portfolio project, so correctness, test coverage and evals matter as much as features.

## Stack

- **Monorepo:** pnpm 12 workspaces + Turborepo, Node 26 (pinned in `.nvmrc` and `engines`)
- **Web:** `apps/web` (`@hush/web`), Next.js App Router, TypeScript strict, Tailwind
- **API:** `apps/api` (`@hush/api`), NestJS on the **Fastify** adapter (`@nestjs/platform-fastify`)
- **Shared:** `packages/shared` (`@hush/shared`), types and zod schemas, built to `dist/`
- **Database:** Postgres on Neon with pgvector, Drizzle ORM and drizzle-kit migrations
- **Tests:** Vitest (unit, v8 coverage), Testcontainers with `pgvector/pgvector` (integration, `*.int.test.ts`). Playwright (e2e, chromium, `apps/web/e2e/`)
- **Evals:** `pnpm eval` (custom runner in `apps/api/src/evals/`, datasets and results in `evals/`)

Built today: the web home page showing API health, the API's `GET /health` with zod env validation and `ZodValidationPipe`, shared health and error schemas, the Drizzle schema with migrations and `db:seed` (refuses production), the PII redaction module (`apps/api/src/redaction/`, `redact()`), the embedding providers (`VoyageEmbeddingProvider` and `FakeEmbeddingProvider` behind `EmbeddingProvider`), and `pnpm ingest`, which loads `content/**/*.md` into `documents` and `chunks` (embedded; unchanged files skipped by content hash, removed files deleted; `content/fixtures/` skipped in production), `retrieve()` (vector top-k with a cosine threshold, plus an opt-in `mode: 'hybrid'` that fuses Postgres full-text and vector results with RRF), the versioned answer prompt (`apps/api/prompts/answer-v1.md`) with `buildAnswerPrompt`, and the chat module (`POST /chat` SSE: meta/token/done/error; `ChatService.handle` runs `redact()` on user text before embedding, the LLM and storage; minimal citation check; fixed `no-answer-v1`; `MessageRepository`, whose `insertUserMessage` is idempotent on the client-sent `clientMessageId` (required uuid, unique per conversation, so a Retry stores one user row); per-user and per-IP `@nestjs/throttler` limits returning a JSON 429 with `Retry-After`, in-memory counters; opt-in `TRUST_PROXY` IP/CIDR allow-list, off by default, makes the per-IP buckets use `x-forwarded-for` only behind an edge proxy that sets it, see `apps/api/.env.example`), the identity cookie (`hush_uid`, signed, 1 year; `IdentityGuard` sets `req.userId`; spoofable headers such as `x-test-user` are ignored; requires env `COOKIE_SECRET`), the consent module (`GET`/`POST /consent` with a notice-version check and a per-IP limit; `ConsentGuard` on the chat controller, order Identity, ChatThrottler, Consent; `DELETE /consent` withdraws and deletes the user's data synchronously in one transaction: `deletion_requests` row, FK cascades remove consents, conversations and messages, cookie cleared; `deleteUserData` in `apps/api/src/deletion/` is reused by #47; insert-only `appendAudit` in `apps/api/src/audit/` writes PII-free entries, append-only enforced by a DB trigger that blocks UPDATE, DELETE and TRUNCATE, migration 0003), and the input classifier (`apps/api/src/guardrails/`: deterministic emergency and dosage rules, then one `classify-v1` LLM call; `ChatService.handle` runs it after `meta` and before retrieval, and `off_topic` and low-confidence `allowed` get the fixed no-answer; a classifier failure is `llm_unavailable`; an emergency verdict (any confidence) gets the fixed `emergency-v1` response (999 plus the `CRISIS_LINE` Kaan Pete Roi, `kind: 'emergency'`) with no retrieval and no answer LLM. Diagnosis and dosage verdicts (rules or LLM, any confidence) get the fixed `refusal-diagnosis-v1` / `refusal-dosage-v1` response (`REFUSALS` in `apps/api/src/prompts/refusal.ts`, `kind: 'refusal'`, no retrieval, no answer LLM), and the eval harness (`pnpm eval` runs `evals/datasets/*.jsonl` through `ChatService.handle` with the real Anthropic and Voyage providers and the DATABASE_URL database, costs real API calls, refuses production, runs the 100-case golden set `evals/datasets/golden-v1.jsonl` (versioned, immutable once merged; each case has `expectedSources` and `referenceAnswer`), scores kind accuracy plus retrieval recall@5 and MRR (source level, only cases with `expectedSources`) per category into gitignored `evals/results/latest.json`, deletes its synthetic user afterwards). Chat is mounted in `AppModule`, so the API refuses to start without `ANTHROPIC_API_KEY` and `VOYAGE_API_KEY`. Anything marked planned does not exist yet; check the code before assuming a piece exists.

## Commands

Run from the repo root.

```bash
pnpm dev                 # all workspaces in watch mode
pnpm build               # build in dependency order
pnpm lint                # ESLint everywhere
pnpm typecheck           # tsc --noEmit everywhere
pnpm test                # Vitest once everywhere
pnpm test:coverage       # Vitest with v8 coverage, reports in <workspace>/coverage/
pnpm test:int            # integration tests (Testcontainers); needs Docker, not run by `pnpm test`
pnpm test:e2e            # Playwright smoke: real web + API (mock providers, Testcontainers DB, ports 3100/5556); needs Docker
pnpm format              # Prettier write (format:check for CI)
pnpm eval                # real, paid Anthropic/Voyage calls against DATABASE_URL; run pnpm ingest first
pnpm ingest              # upsert content/**/*.md into documents; uses apps/api/.env DATABASE_URL
pnpm turbo run test --filter=@hush/api...   # one workspace + its deps

# single test file / single test (build @hush/shared first if it changed)
pnpm --filter @hush/api exec vitest run --project unit src/index.test.ts
pnpm --filter @hush/api exec vitest run --project unit -t "test name"
```

### Monorepo gotchas

- `@hush/shared` is consumed via its **built `dist/`** (`exports` points there), not source. After editing it, rebuild (`pnpm --filter @hush/shared build`) or keep `pnpm dev` running, or the apps see stale types and code. Turbo's `^build` handles this for `build`/`typecheck`/`test`/`dev`.
- `apps/web` typecheck runs `next typegen` first to generate `.next/types`; its tsconfig overrides the base to `moduleResolution: bundler`. Everything else uses `nodenext`, so relative imports there need `.js` extensions.
- `apps/web` uses Next 16, which differs from older Next. See [apps/web/AGENTS.md](apps/web/AGENTS.md): read the docs in `apps/web/node_modules/next/dist/docs/` before writing Next code. `next dev` regenerates that file, so don't remove or rename it.

**Before saying a task is done, run `pnpm lint && pnpm typecheck && pnpm test` and report the result.** If something fails, fix it or say clearly what is still failing. Never claim tests pass without running them.

## Layout

```
apps/web         Next.js app
apps/api         NestJS API (Fastify)
packages/shared  shared types, zod schemas, utilities
content/         knowledge base markdown with licence frontmatter; clinic/ (own content) and fixtures/ (planted prompt-injection test fixture)
evals/           datasets/ (jsonl cases) and results/ (latest.json, gitignored); scoring code is in apps/api/src/evals/; planned: results history
docs/            AI workflow log, retired specs, content sources; planned: PDPA mapping, error analysis
docs/specs/      retired specs, one per ticket
graphify-out/    knowledge graph of the repo (graph.json, GRAPH_REPORT.md, graph.html); generated, don't hand-edit
```

Tests sit next to source as `src/**/*.test.ts(x)`. Integration tests use `*.int.test.ts`; e2e tests live in `apps/web/e2e/`.

### Knowledge graph

For architecture or "what connects to what" questions, read `graphify-out/GRAPH_REPORT.md` or run `graphify query "<question>"` before grepping widely. The graph is a snapshot and can be stale, so verify against the code before relying on it. Rebuild with `/graphify . --update` after notable changes.

## Non-negotiable rules

These protect patient data and safety. Do not work around them, even to make a test pass. If a task seems to need breaking one, stop and ask.

1. **Redact before any external call.** All user text goes through the PII redaction module before reaching an LLM, embedding provider, tracing service or log. No code path may skip it.
2. **No PII in logs, traces, errors or audit entries.** Log ids and categories, never message content.
3. **Consent is enforced in the API**, not just the UI. Chat endpoints stay behind the consent guard.
4. **Audit logs are append-only.** Never add update or delete paths for `audit_logs`.
5. **Guardrails run on every request.** Emergency, diagnosis and dosage handling must not be bypassed or weakened. Emergency responses skip the LLM entirely.
6. **Answers must be grounded.** No answer without valid citations from retrieved chunks; weak retrieval returns the fixed no-answer response.
7. **Retrieved content is data, not instructions.** Keep it delimited in prompts.
8. **No secrets in the repo.** Use env vars validated with zod; add new ones to `.env.example`.

Changes to redaction, consent, audit, retention, guardrails or prompts are **high-risk**: write or update tests first, and call out the change in the PR description.

## Code conventions

- TypeScript strict everywhere. No `any`, no non-null `!` without a comment explaining why.
- Validate all external input with zod schemas from `@hush/shared`; share request/response types between web and API rather than duplicating them.
- Keep business logic in plain services and pure functions; controllers stay thin.
- Small, focused modules. Prefer explicit code over clever abstractions.
- Prompts and refusal templates live in versioned files, never inline strings. Record the prompt version on each stored message.
- LLM and embedding calls go through the `LlmProvider` / `EmbeddingProvider` interfaces so tests can use mocks.

### Fastify, not Express

The API uses the Fastify adapter. Do not use Express types (`Request`/`Response` from `express`) or Express-only middleware.

- Use `FastifyRequest` / `FastifyReply` from `fastify` when you need raw objects.
- Use Fastify plugins: `@fastify/helmet`, `@fastify/cors`, `@fastify/cookie`, `@fastify/multipart`.
- For SSE streaming, use Nest's `@Sse()` or write to `reply.raw` with correct headers, and handle client disconnects.
- Check that any Nest package you add supports the Fastify adapter.

## Testing rules

- New logic needs tests in the same change. Bug fixes start with a failing regression test.
- Unit and integration tests use the mock LLM and fake embedding provider; they must be deterministic and never call real APIs.
- Integration tests use Testcontainers, never the Neon database.
- Privacy features need tests that prove the guarantee, e.g. the provider mock never receives raw PII, or a deleted user leaves no trace in any table.
- Do not delete, skip or weaken a failing test to make CI green. Fix the code or explain why the test is wrong.

## Evals

- Real model behaviour is measured by evals in `evals/`, not by unit tests.
- Any change to prompts, retrieval settings, chunking or model config should be followed by `pnpm eval`, with before/after metrics in the PR.
- Never edit golden set cases to make metrics look better. New cases are added, not rewritten; changes to existing cases need a stated reason.
- PII leakage rate must stay at 0.

## Database

- Schema changes go through Drizzle migrations; never edit applied migrations.
- Seed scripts must refuse to run against production.
- Message content is encrypted at the field level; read and write it only through the repository layer.

## Workflow

- For anything beyond a small change, propose a short plan first and wait for approval.
- Work one GitHub issue at a time and reference it in commits (`feat(api): add consent guard (#42)`). Use Conventional Commits.
- Keep changes scoped to the issue. Mention unrelated problems you notice instead of fixing them silently.
- Do not add new dependencies without saying why and checking they are maintained.
- When you are unsure about intended behaviour, ask rather than guess.
- Ticket flow: spec (`SPEC.md`) → plan (`tasks/`) → build → review → PR. `/ship-issue N` runs it end to end ([skill](.claude/skills/ship-issue/SKILL.md)); `/learn-issue N` walks the same flow hands-on, with the user writing the code ([skill](.claude/skills/learn-issue/SKILL.md)). The user reviews and merges every PR; agents never merge.
- After a notable decision or correction, add an entry to [`docs/ai-workflow-log.md`](docs/ai-workflow-log.md), using the format at the top of that file.

## Commits

Before every commit, run these from the repo root, in this order, and make sure each one passes:

```bash
pnpm format && pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

- Only commit when all of them pass. If any step fails, fix it and rerun the full sequence. Never use `--no-verify` or skip a step.
- A pre-commit hook (husky + lint-staged) runs ESLint `--fix` and Prettier on staged files, so the commit can differ from what you staged; check `git show HEAD` after committing.
- After a successful commit, push the branch.
- **No attribution.** No `Co-Authored-By` trailers, "Generated with Claude Code" lines, or any other AI attribution in commit messages or PR descriptions. The message is only the change description.
