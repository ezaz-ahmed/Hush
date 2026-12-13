# Spec: Playwright setup (#55)

## Objective

Add a Playwright e2e harness that boots the real web app and the real API against a throwaway Testcontainers pgvector database, with the mock LLM and fake embedder, and keeps a trace and screenshot of every failed test. One smoke test proves the stack is wired. No further e2e features. Not high-risk: no change to redaction, consent, audit, retention, guardrails, prompts or any production code path (the API runs its full guard chain; only the three provider tokens are swapped, outside the production build).

## Acceptance criteria

1. `pnpm test:e2e` (root, via a Turbo `test:e2e` task) runs Playwright from `apps/web`, chromium only. It is not part of `pnpm test` or `pnpm test:int`.
2. Playwright `webServer` starts two processes, `reuseExistingServer: false` (never attach to a dev server, which points at Neon and real providers): the API e2e server on `localhost:5556` (ready when `GET /health` is 200) and the web app built and started with `next build && next start --port 3100` and `API_URL=http://localhost:5556`. Ports differ from dev (5555, 3000), so e2e runs alongside `pnpm dev`.
3. The API e2e server (`apps/api/src/e2e/server.ts`, `pnpm --filter @hush/api e2e:server`):
   - refuses to start when `NODE_ENV` is `production` (trimmed, case-insensitive) before opening anything; the check is a pure exported function with a unit test;
   - starts `startTestDb()` (pgvector container, all migrations applied; `TestDb` gains `url`), sets `DATABASE_URL` to it **before** importing `AppModule`, and asserts the validated `DATABASE_URL` equals the container URL before listening (a developer's `apps/api/.env` must never win);
   - builds the app like `app.int.test.ts`: `Test.createTestingModule({ imports: [AppModule] })` overriding `LLM_PROVIDER` (`MockLlmProvider`, fixed reply), `CLASSIFIER_LLM_PROVIDER` (`classifierReplying('allowed')`) and `EMBEDDING_PROVIDER` (`FakeEmbeddingProvider`), then `createFastifyAdapter` + `configureApp`, so identity, throttler, consent, redaction and guardrails run unchanged;
   - on SIGTERM/SIGINT closes the app, then stops the container (Ryuk is the backstop on SIGKILL).
4. `playwright.config.ts`: `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `forbidOnly` in CI, reporters `list` + `html` (`open: 'never'`). `apps/web/test-results/` and `apps/web/playwright-report/` are gitignored and lint/prettier-ignored.
5. One smoke test `apps/web/e2e/smoke.spec.ts`: home page shows `api: ok`; then `/chat` shows the consent screen, clicking "I agree" reveals the "Your question" textbox (proves browser to Next rewrite to API to test DB write and cookie; `/health` alone never touches the DB). No content ingest: the chat is not exercised.
6. CI runs e2e after `pnpm build`: install chromium with deps, `pnpm test:e2e`, upload `test-results/` and `playwright-report/` as an artifact on failure. Job timeout raised to 20 min.
7. `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` pass locally.

## Design decisions

- **Playwright lives in `apps/web`** (`e2e/` folder, `@playwright/test` devDependency). It tests the web app; a separate `e2e` workspace would add package, tsconfig and lint wiring for no gain. Vitest's `--dir src` already excludes `e2e/`; `tsconfig.json` `include` gains `e2e` and `playwright.config.ts`.
- **Mock providers via a test-only entry point, not an env flag.** Nothing in `src/main.ts`, `ChatModule` or the env schema changes, so production has no switch to flip. The entry point is excluded from `tsconfig.build.json` (`src/e2e/**`), never reaches `dist/`, and also refuses `NODE_ENV=production`.
- **Why it is compiled, not run with tsx:** Nest DI needs decorator metadata, which esbuild (tsx) drops. `tsconfig.e2e.json` extends `tsconfig.json` (so `testing/` helpers are included), excludes `*.test.ts`, and emits to `apps/api/e2e-dist/` (gitignored, lint/prettier-ignored). Same depth as `dist/`, so the `../../prompts` and `../../../drizzle` URLs resolve. `e2e:server` = `tsc -p tsconfig.e2e.json && node e2e-dist/e2e/server.js`.
- **The DB is owned by the API e2e process, not Playwright `globalSetup`:** Playwright starts `webServer` before `globalSetup`, so a URL created in `globalSetup` cannot reach the API's env. One process owning the container also means one cleanup path.
- **Web is built and started, not `next dev`:** Next 16's lockfile blocks a second `next dev` in the same project, and the production build is what ships. `API_URL` is read at build time for rewrites, so the build gets the e2e URL. It overwrites `apps/web/.next`; Turbo keys `build` on `API_URL`, so the next `pnpm build` rebuilds or restores.
- **Fixed, non-secret e2e env:** `PORT=5556`, a fixed 32+ char `COOKIE_SECRET` in the Playwright config. No new API env vars, so `.env.example` is unchanged.
- **New dependency:** `@playwright/test` (Microsoft, actively maintained), required by the issue. Pinned exact like other test deps.
- **CI runs e2e** because a harness nobody runs rots, and stack boot (env, migrations, rewrites, cookie) is what unit and integration tests cannot see. Docker is already used by `test:int` on `ubuntu-latest`; chromium only keeps install around a minute.
