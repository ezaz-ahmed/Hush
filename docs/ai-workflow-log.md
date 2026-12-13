# AI workflow log

Notable decisions and corrections from AI-assisted work on Hush, newest first. Add an entry when a decision is one a later session could get wrong, or when you correct something an agent did. Every entry cites a commit or PR.

Format:

```markdown
## YYYY-MM-DD: <short title> (#<issue>)

- **Context:** what was asked or what went wrong
- **Decision:** what changed and why
- **Verified by:** the command, test or review that confirmed it
- **Source:** commit sha(s) and/or PR number
```

## 2026-12-13: Retrieval metrics call retrieve() in the eval pipeline, not through ChatService (#65)

- **Context:** recall@5 and MRR need the ranked retrieved sources for each question. `ChatService.handle` keeps them local, and the `done` event only carries cited sources, which the model chooses and which are empty on refusals and no-answers.
- **Decision:**
  - `withEvalPipeline` builds `retrieveSources`: `redact()` the question, then `retrieve(db, embedder, text)` with no options, so it uses the same defaults as ChatService. The chat contract and ChatService stay unchanged.
  - Scoring takes the first 5 chunks (what the answer LLM sees), then dedupes their sources in order. Only cases with non-empty `expectedSources` are scored (46 of 100 in golden v1). A retrieval failure scores 0 and is counted in `errors`, matching how kind accuracy treats errors.
  - Tuning `DEFAULT_MIN_SCORE` was left out: it needs before/after `pnpm eval` numbers.
- **Verified by:** unit tests for `retrievalScores`, the summary and `runEval`; `pipeline.int.test.ts` shows no raw PII reaches the embedder on the new path; Opus review approved with no must-fix findings. `pnpm eval` not run yet (paid), so there is no baseline.
- **Source:** 3c06a11, PR #150

## 2026-12-12: Golden set v1 is frozen at merge, so ambiguous labels were fixed first (#64)

- **Context:** Review of the 100-case golden set found labels likely to flip on the first `pnpm eval`: a diagnosis case with a breathing symptom (could be emergency), no-answer cases the KB partly answers, and answerable cases the classifier may treat as diagnosis. One replacement no-answer case (pharmacy name) was itself answered by `delivery.md`. Separately, `golden.test.ts` reads `evals/datasets/` and `content/`, which Turbo did not hash, so dataset edits replayed a cached test pass.
- **Decision:**
  - Rewrite the ambiguous cases before merge, because CLAUDE.md eval rules make v1 immutable after it (later fixes need a stated reason; new cases go into `golden-v2.jsonl`). Each replacement no-answer case was checked as a real gap by grepping `content/clinic/`.
  - `expectedSources` holds `documents.source` paths (the issue's "expected source ids"), so #65 compares strings with no mapping.
  - Add `$TURBO_ROOT$/evals/datasets/**` and `$TURBO_ROOT$/content/**` to the `test` and `test:coverage` inputs in `turbo.json`.
- **Verified by:** `golden.test.ts` (counts, kinds, sources exist, PII redacted); `pnpm turbo run lint typecheck test --force`; `--dry=json` shows the dataset in the api test inputs. `pnpm eval` not run yet (paid).
- **Source:** eced297, PR #149

## 2026-12-12: Custom eval runner in the API, not promptfoo (#63)

- **Context:** #63 needs `pnpm eval` over the real chat pipeline.
- **Decision:**
  - A small TypeScript runner in `apps/api/src/evals/` calls `ChatService.handle` directly; promptfoo would need a wrapper around that same code plus a large dependency tree.
  - Root `evals/` holds only data (`datasets/`, `results/`). Raw questions go only to `handle()`, so redaction stays the single choke point, and results files carry case ids, not question text.
  - Evals use whatever `DATABASE_URL` points to (like `pnpm ingest`), refuse production, and delete their synthetic user in `finally`.
- **Verified by:** unit tests for parsing, scoring and the runner; `pipeline.int.test.ts` (cleanup and no raw PII at the providers).
- **Source:** PR #148 (#63)

## 2026-12-12: TRUST_PROXY is an opt-in allow-list, Next does not set x-forwarded-for (#122)

- **Context:** Behind the Next `/api` rewrite every request reaches the API from Next's address, so the per-IP rate limits collapse into one bucket.
- **Decision:**
  - `TRUST_PROXY` accepts only IPs/CIDRs (no `true`, `*`, hop counts or `/0`): Fastify 5.12 ignores a numeric value. Unset trusts nobody.
  - Next 16.4 adds no `x-forwarded-for` on a rewrite, so set it only when an edge proxy in front of Next writes the header; otherwise any client could choose its bucket.
  - `main.ts` validates env before building the Fastify adapter (`createFastifyAdapter`), because `trustProxy` is read at construction.
- **Verified by:** `trust-proxy.test.ts` (spoofed XFF, untrusted peer, unset), `env.test.ts`, and a manual run: `TRUST_PROXY='*' node dist/main.js` exits 1 with `Invalid env: TRUST_PROXY`.
- **Source:** PR #147 (#122)

## 2026-12-12: Refusal templates; chat mounted, keys required at boot (#51)

- **Context:** #49 sent diagnosis and dosage to the generic no-answer "until #51". With all guardrails done, chat could go live.
- **Decision:**
  - Diagnosis and dosage get frozen `refusal-*-v1` templates (wording approved by the user), at any confidence like emergency. `off_topic` keeps no-answer.
  - `ChatModule` is mounted, so the API fails at boot without `ANTHROPIC_API_KEY` or `VOYAGE_API_KEY` (existing factory behaviour, not made zod-required so ingest and tests are unchanged).
  - Unit tests override the providers so they never need keys. `app.int.test.ts` proves identity, consent, guardrails and the chat throttler (chat limits win) through `AppModule`.
- **Verified by:** `pnpm lint && pnpm typecheck && pnpm test && pnpm test:int`.
- **Source:** PR #142 (#51)

## 2026-12-08: Bangladesh numbers replace the issue's Singapore numbers (#50)

- **Context:** Issue #50 asked for 995 and SOS 1767, which are Singapore numbers. The clinic is in Bangladesh: the content says 999, and `EMERGENCY_NUMBER` is already `'999'`. The spec agent correctly refused to guess a crisis-line number. Later, the build agent reported `CRISIS_LINE` as `as const` when the edit had silently missed; the coordinator caught it by reading the file.
- **Decision:**
  - The user chose 999 plus Kaan Pete Roi (09612-119911, 3pm–3am daily, from the source below). The criterion is amended in the PR.
  - The numbers are written into the frozen `emergency-v1.md` template, and a test checks the template contains the shared constants. One version can't silently mean different numbers.
  - Any `emergency` verdict, at any confidence, gets the fixed response.
  - Re-verifying the numbers is a pre-launch checkbox in the PR.
- **Verified by:** The coordinator ran `pnpm lint && pnpm typecheck && pnpm test` (shared 96, api 987, web 211) and `pnpm test:int` (175), and read the file to confirm the `as const` fix. The number came from https://kaanpeteroi.org/helpline-service/.
- **Source:** 75f3772, PR #141

## 2026-12-08: Emergency rules widened after review; classifier fails safe (#49)

- **Context:** The first input-classifier build matched only narrow emergency wording. The Opus review found "my chest hurts", "short of breath", "I want to die", "he passed out", plural "seizures" and stroke signs all returned no rule match. Those cases would have depended on the LLM, which goes against rule 5's aim. The security audit also raised a redaction concern. That concern came from diffing against a stale local `main`, and was dismissed after checking `origin/main`.
- **Decision:**
  - Emergency patterns were widened, and priapism added. Whitespace and hyphens are collapsed before matching.
  - Over-blocking is accepted as the safe direction. Known false positives, such as side-effect questions, are left for the #68 evals.
  - The user chose these defaults:
    - Off-topic gets `no-answer-v1` until #51.
    - A classifier failure is `llm_unavailable` and never falls through to answering.
    - Only `allowed` with confidence of at least 0.7 is answered.
- **Verified by:** A re-review re-ran every missed phrase through `matchRules`, plus a ReDoS timing check. The coordinator ran `pnpm lint && pnpm typecheck && pnpm test` (api 983, web 211, shared 95) and `pnpm test:int` (171).
- **Source:** 2d259ad, PR #140

## 2026-12-08: Slimmer ship-issue pipeline (no issue)

- **Context:** A review of the whole project found that `/ship-issue` used about 8 to 12 agents per ticket, and several steps repeated each other. There were two review passes (an Opus review, then a code, security and test review), a separate test step after test-first building, and one build agent per task, each re-reading the same context. `shipping-and-launch`, a production-launch checklist, ran on every PR. A Haiku agent was expected to fix failed commit checks.
- **Decision:** The user approved a leaner pipeline with 4 agents, or 5 for high-risk work:
  - recon (Haiku)
  - spec and plan (Opus, one agent, specs about 40 lines)
  - build (one Sonnet agent for the whole plan)
  - review (Opus, plus a security audit in parallel when high-risk, at most one fix loop sent back to the same build agent)
  - a verify step where the coordinator runs lint, typecheck and test itself
  - commit and PR (Haiku), which stops and reports on failure instead of fixing it

  The approval gate for high-risk work, the commit rules, no attribution and never merging are unchanged. `shipping-and-launch` is kept for #88.

- **Verified by:** the root format, lint, typecheck, test and build run before the commit. The new pipeline has not yet been run on a ticket.
- **Source:** commit `7ab0925` on branch `43-append-only-audit-log`

## 2026-12-08: Audit trigger now, conversation-access and admin entries deferred (#43)

- **Context:** #43 asks for an append-only audit log that records conversation access and admin actions. The only code that touches a conversation today is `ChatService.resolveConversation`, which returns no content, and there is no admin or admin auth yet.
- **Decision:** This ticket adds only the database guarantee: a statement-level trigger (migration 0003) that rejects UPDATE, DELETE and TRUNCATE on `audit_logs`. No new audit actions. Conversation-access entries come with #44 and #47, admin actions with #44. The trigger does not defend against the table owner (no REVOKE). If #46 retention ever needs to purge audit rows, it needs its own migration.
- **Verified by:** `apps/api/src/audit/audit.int.test.ts`, seen failing before the migration (the three statements succeeded) and passing after; `pnpm test:int`.
- **Source:** PR #137, commit `18d89f6`

## 2026-12-08: Synchronous deletion on consent withdrawal, minimal audit writer first (#42)

- **Context:** #42 makes consent withdrawal delete the user's data. We needed to choose between a queued deletion job and deleting inside the request, and where the first audit entries come from.
- **Decision:** The user decided on synchronous deletion inside the withdrawal transaction, not a queued job: there is no scheduler until #46, it is all-or-nothing, and the `deletion_requests` row allows an async job later. A minimal insert-only audit writer lands here before #43, with two entries: `consent.withdrawn` and `user_data.deleted`. Correction found during build: `requested_at` is truncated to milliseconds so the receipt equals the stored row.
- **Verified by:** consent withdrawal unit and integration tests, plus the root format, lint, typecheck and test run.
- **Source:** branch `42-consent-withdrawal-triggers-data-deletion` (PR pending)

## 2026-12-07: Identity cookie and consent enforcement decisions (#41)

- **Context:** #41 adds consent records with notice versioning and API enforcement, replacing the test-only `x-test-user` header with a real identity.
- **Decision:** Identity is a signed `hush_uid` cookie with a 1-year lifetime. Audit entries for consent changes are deferred to #43. A per-IP limit was added to `POST /consent` so it cannot be used to create unlimited user rows. Chat UI handling of 403 (consent missing or stale) is deferred. Correction: the "ignores spoofed header" test had been switched to `x-forwarded-user` only to make a grep for `x-test-user` come back empty. It was restored to cover `x-test-user` too, because the old backdoor must stay proven dead; the grep matching test files is fine.
- **Verified by:** identity guard and consent integration tests, plus the root format, lint, typecheck, test, build and `pnpm test:int`.
- **Source:** branch `41-consent-records-with-notice-versioning-and-api-enforcement` (PR pending)

## 2026-12-07: Redact once in `ChatService.handle` and store redacted text (#40)

- **Context:** #40 wires the #38 redaction module into chat. We needed to decide where redaction runs and whether stored user messages keep the raw text.
- **Decision:** `redact()` is the first statement of `ChatService.handle`. Storage, query embedding, the prompt and logs all come after it, so no caller can skip it. A branded `RedactedText` type was rejected because it would change the `retrieve` and prompt interfaces that ingestion shares. The user confirmed that stored user text is the redacted text, so history and the `/my-data` export show placeholders such as `[NAME_1]`. The placeholder mapping is discarded, and category counts are not logged yet. Guardrails (#49–#51) will see redacted text.
- **Verified by:** integration tests that record every embedder and LLM call and every stored row on the grounded, no-answer and error paths, plus one test per PII value. Replacing the redact line with a passthrough fails 12 tests. Code, security and test reviews all gave GO.
- **Source:** branch `40-apply-redaction-before-every-llm-and-embedding-call` (PR pending)

## 2026-12-07: #39 property tests and review findings in phone redaction (#39)

- **Context:** #39 adds exhaustive redaction tests. Strengthened fast-check properties found an international-phone run-on that already existed on main: a number ending a sentence (`+44 ... 0958. 9123 4567`) swallowed `. ` and the next number, leaving digits behind. Review also caught a regression in the new full-width fold: a stray full-width digit next to an ASCII phone defeated the digit guards, so the number was no longer redacted.
- **Decision:** `detectPhone` runs the original ASCII pass first, then the folded pass on a masked copy, replacing in document order with shared state. The international separator no longer accepts a dot followed by whitespace. The user accepted the trade: formats like `+1. 415 555 0132` are now a pinned known miss, as are mixed-width numbers.
- **Verified by:** failing regression tests first, then `pnpm --filter @hush/api exec vitest run --project unit src/redaction`, properties at several extra seeds, and the root lint, typecheck, test and build.
- **Source:** branch `39-exhaustive-unit-tests-for-pii-redaction` (PR pending)

## 2026-11-29: #38 redaction defaults and leaks caught in review (#38)

- **Context:** #38 adds the PII redaction module (`apps/api/src/redaction/`): emails, SG and international phones, NRIC/FIN, dates of birth and names. It is not wired into chat until #40.
- **Decision:** The user confirmed these defaults:
  - Dates of birth are redacted only after a cue such as "born" or "DOB".
  - An uppercase NRIC is redacted even when its checksum is wrong.
  - Names are found by heuristics with no library, capped at 4 words.
  - The module is plain functions, with no `restore()` and no Nest service.
  - SG 4+4 digit pairs are redacted even when they are dose ranges such as "3000-4000 IU". These are accepted false positives for #39.

  Three review rounds found leaks that the first tests missed:
  - a rejected name run swallowing the next cue;
  - a placeholder the user typed colliding with a real one;
  - `name:Tan`;
  - uppercase `S/O`;
  - overlapping names;
  - connectors counting toward the word cap;
  - dotted initials such as `S.K.`;
  - the mapping printing through `util.inspect`, which Nest's logger uses. It is now a `PiiMapping` that prints as redacted.

  The privacy tests compared output only against values the detectors had found, so a missed value could never fail them. They now check exact expected text and hand-written PII lists. The M-series NRIC check table comes from the community implementation IonBazan/NRIC; ICA has not published one.

- **Verified by:** `redact.test.ts`, `nric.test.ts`; Opus code review, security audit and test review.
- **Source:** PR for #38

## 2026-11-29: #37 accessibility decisions and review catches (#37)

- **Context:** #37 adds accessibility and mobile responsiveness to the chat, consent and my-data pages.
- **Decision:** The polite live region announces the full answer (the user's choice). The input uses a `readOnly` textarea, not `disabled`, so focus is not lost while a reply streams. Because the live region is hidden from role queries, DOM tests use a per-file `configure({ defaultIgnore: 'script, style, [role="status"]' })` and query the region explicitly via `getByRole('status')`. Review caught that `break-words` alone does not stop shrink-wrapped flex bubbles overflowing (they needed `max-w-full` plus `wrap-anywhere`), and that the `disabled === false` assertions had become vacuous after the readOnly switch. The manual checklist (`docs/a11y-checklist.md`) is left to the user to run before merge.
- **Verified by:** `chat.test.tsx`, `chat-dom.test.tsx`, `globals-css.test.ts`; review. The manual checklist has not been run.
- **Source:** PR for #37

## 2026-11-29: #36 is web plus contract; deletion is queued, both buttons kept (#36)

- **Context:** The `/my-data` page needs export, delete and withdraw, but no consent, export or delete endpoint or user identity exists yet (#41, #42, #47).
- **Decision:** Web and the shared zod contract only (`GET /me/data`, `DELETE /me`, `DELETE /consent`); the server lands in #47 and #42. The user kept both Delete and Withdraw buttons. Deletion returns a queued 202 `{ requestedAt }` receipt, and the UI says "is being deleted", shown only after a valid receipt. Privacy notice v1 is unchanged until #46 sets retention (changing it forces re-consent). The export excludes audit events, guardrail decisions, prompt versions and internal ids. `audit_logs` rows are never deleted (rule 4).
- **Verified by:** `my-data.test.ts` (shared), `my-data-client.test.ts`, `my-data-dom.test.tsx`, `my-data/page.test.tsx`; no real end-to-end run is possible until #42/#47.
- **Source:** PR for #36

## 2026-11-28: Emergency number is 999 (Bangladesh), not #50's 995 / SOS 1767 (#35)

- **Context:** Issue #50's body asks for "995" and "SOS 1767", which are Singapore numbers, but the clinic is set in Bangladesh (#17/#18) and all content already says 999. #35 also needed a way to tell refusals and emergencies apart before the server guardrails (#49–#51) exist.
- **Decision:** The user chose 999. It lives once in `@hush/shared` as `EMERGENCY_NUMBER`, and the web builds the `tel:` link from it; #50's template should be tested against the same constant, and #50's issue body needs updating. The contract widens the existing `done.kind` to `answer | no_answer | refusal | emergency` (no new event). The API still only emits `answer`/`no_answer`; #49–#51 add the rest. `no_answer` and `refusal` share one amber "Hush can't answer this" notice. The emergency `role="alert"` stays inside the polite message log; a possible double screen-reader announcement was accepted over moving it out of conversation order.
- **Verified by:** `emergency.test.ts`, shared `chat.test.ts`, `chat-state.test.ts`, `chat.test.tsx`, `chat-dom.test.tsx` (unknown kind fails closed); Opus review, then code review, security audit and test review all GO.
- **Source:** PR for #35

## 2026-11-27: #34 is web-only consent; #41 owns the endpoints, identity and guard (#34)

- **Context:** Issue #34 says the consent screen "records consent through the API", but no consent endpoint exists, and #41 already lists "Endpoints to grant and read consent" with the guard. Building `POST /consent` here would also force the user-identity decision early and ship a consent API with no guard behind it.
- **Decision:** The user chose web-only. #34 ships the `/privacy` notice (`PRIVACY_NOTICE_VERSION = 'v1'`, text-only sha256 test forces a version bump on any wording change), a fail-closed `ConsentGate` around `<Chat />`, `consent-client` (`GET`/`POST /api/consent`), and the shared zod contract (`grantConsentRequestSchema`, `consentRecordSchema`; no user id in the body) that #41 must implement. The UI gate is not enforcement; rule 3 is met only when #41's guard lands. Notes for #41: accept only the current notice version (or cap `noticeVersion` length), and use `SameSite` or CSRF protection if identity is a cookie. The v1 notice describes redaction and encryption that are still planned (#40); this is acceptable only while `ChatModule` stays unmounted.
- **Verified by:** `consent-gate-dom.test.tsx` (pending, 404, old version, POST failure, unmount abort), `consent-client.test.ts`, `privacy/page.test.tsx`; Opus review, then code review, security audit and test review all GO after fixes.
- **Source:** PR for #34

## 2026-11-27: Citation "link" is the optional frontmatter `url`; no source page (#33)

- **Context:** Issue #33 asks for a Sources panel with title, excerpt and link, but the API's `done` citations carried only ids and a file path, and none of the clinic content files has a public URL.
- **Decision:** The user chose the optional http/https frontmatter `url`, shown as "View source" only when present, so no links appear until public sources are ingested; a page rendering each content file was rejected as extra scope. The API sends the full chunk as `excerpt` (leading heading stripped) and the UI clamps it to 3 lines. `done` citations gain `title`/`excerpt`/`url` from the chunks retrieval already returns (no extra queries); stored citations keep their 3-field shape (no migration); the prompt is unchanged. The marker regex moved to `@hush/shared` (`CITATION_MARKER`) so the API check and the web renderer share it.
- **Verified by:** Shared schema tests (rejects `javascript:`/`ftp:` urls), `chat.service.int.test.ts` (fields per chunk, first-use order), `citations.test.ts` (mutation-checked), `chat-dom.test.tsx`; Opus review, security audit and test review all GO.
- **Source:** PR for #33

## 2026-11-27: SSE needs `no-transform` to stream through the Next rewrite (#32)

- **Context:** The chat UI calls the API through Next's `/api/:path*` rewrite. A local check with a stub SSE server under `next start` showed Next's built-in gzip buffers the whole stream when the client sends `Accept-Encoding: gzip` (browsers always do): all frames arrived together at ~3.5 s instead of ~700 ms apart. `content-encoding: identity` did not help.
- **Decision:** The user chose a one-line API change in #32 instead of `compress: false` (which disables gzip for every page): the SSE reply sends `cache-control: no-cache, no-transform`, which Next's compression skips. Also decided in #32: four dev deps (jsdom, Testing Library react/dom/user-event) so the chat container has real DOM tests; a retry after `meta` stores the user message twice, accepted and filed as a follow-up API issue.
- **Verified by:** Stub re-run with `no-transform` (frames ~700 ms apart, no `Content-Encoding`); `chat.controller.test.ts` and `chat.int.test.ts` assert the header.
- **Source:** PR for #32

## 2026-11-27: Chat rate limiting is API-only; 429 UI moves to #32 (#31)

- **Context:** Issue #31 asks for per-user and per-IP limits with `@nestjs/throttler` and a 429 "handled in the UI", but there is no chat UI yet (#32).
- **Decision:** The user chose API-only. `ChatThrottlerGuard` sits on `ChatController` (not app-wide, so `/health` is unaffected) and rejects before `reply.hijack()`, so a 429 is plain JSON `{ statusCode, error, retryAfter }` (shared `rateLimitErrorSchema`) with a single `Retry-After` header; per-limit headers are off and nothing is logged. Two named limits over 60 s: `ip` (`req.ip`) and `user` (`chatUserId`, skipped unless a valid uuid). Defaults `CHAT_RATE_LIMIT_PER_USER=10`, `CHAT_RATE_LIMIT_PER_IP=30`. Counters are in memory, per process. `trustProxy` is deferred to deployment: behind a proxy the IP limit acts as one global limit. #41 must order guards identity, then throttler, then consent. #32 must render the 429 using `rateLimitErrorSchema`.
- **Verified by:** `chat-throttler.guard.test.ts`, `chat-throttler.int.test.ts` (8 cases incl. no LLM/embedding/DB work on 429 and no logging), `env.test.ts`, `errors.test.ts`; Opus review with no must-fixes.
- **Source:** PR for #31

## 2026-11-27: Weak-retrieval no-answer already shipped in #28; #30 adds the below-threshold test (#30)

- **Context:** Issue #30 asks to skip the LLM and return a fixed "I do not know, contact the clinic" response when no chunk passes the threshold. #28 already did this (`ChatService` returns `no-answer-v1` when `retrieve()` is empty), but its tests emptied the `chunks` table, so the case of chunks existing but none passing the threshold was never tested.
- **Decision:** The user chose a test-only PR instead of the full spec, plan and review pipeline. A new integration test stores the question's vector negated (cosine -1), asserts `retrieve()` returns `[]` while chunks exist, then checks there is no LLM call, `done` is the no-answer, and the text says to contact the clinic. A subagent first used unrelated text, which scored 0.29 against the 0.3 threshold. That was too close, so it was replaced by the negated vector.
- **Verified by:** `chat.service.int.test.ts` (24 passed)
- **Source:** PR for #30

## 2026-11-27: Chat endpoint built but not mounted; `done` is authoritative (#28)

- **Context:** Issue #28 adds `POST /chat` with SSE, but redaction (#40), consent (#41) and guardrails (#49–#51) do not exist, so a live route would send raw user text to external providers (rules 1, 3, 5).
- **Decision:** The user chose build-don't-mount: `ChatModule` is fully tested but not imported into `AppModule`, and a test in `app.test.ts` asserts `POST /chat` returns 404. The user id comes from `@ChatUserId()`, set by a guard that #41 owns (401 if missing); tests install their own guard. Tokens stream before citations are checked, so `done` is authoritative: it carries the checked content or the fixed no-answer, and #32 must replace streamed text with `done.content`. A minimal `checkCitations` and `no-answer-v1` ship here (#29 and #30 extend them in place). `fastify@5.12.8` is now a direct dependency of `@hush/api` for the `FastifyRequest`/`FastifyReply` types (already transitive via `@nestjs/platform-fastify`).
- **Verified by:** `chat.int.test.ts`, `chat.service.int.test.ts`, `message.repository.int.test.ts`, `citations.test.ts`, `sse.test.ts`, `chat-user.decorator.test.ts`, `no-answer.test.ts`, `app.test.ts`, `packages/shared/src/schemas/chat.test.ts`
- **Source:** PR for #28

## 2026-11-27: Answer prompt is a pinned plain file; delimiters are escaped, not nonced (#27)

- **Context:** Issue #27 needs a versioned answer prompt with citation rules and delimited retrieved content. The first draft of rule 2 said to cite every statement, which conflicts with rule 1 (the fixed no-answer response when sources do not cover the question).
- **Decision:** The prompt lives as a plain file `apps/api/prompts/answer-v1.md`, outside `src/` and ignored by Prettier so formatting cannot change it. It is read at load, and a test pins its sha256, so any wording change needs a new version (`answer-v2`) rather than an edit. `buildAnswerPrompt` escapes `& < > "` in chunk text, titles and the question instead of using per-request nonce delimiters: it is pure and deterministic, and a retrieved chunk cannot close `<source>` or forge another source id. The user approved a rule 2 wording tweak that scopes "cite every statement" to answers given from sources, removing the conflict with rule 1.
- **Verified by:** `answer-prompt.test.ts` (hash pin, breakout payload tag counts, fixture injection stays inside `<source id="S1">`), 100% coverage of `src/prompts`, dist import prints `answer-v1`.
- **Source:** PR for #27

## 2026-11-27: Hybrid retrieval is opt-in and gated by cosine on both lists (#26)

- **Context:** Issue #26 asks for Postgres full-text search fused with vector results by RRF, plus a flag to compare the two in evals. RRF scores are not comparable to cosine, so a naive fusion could let keyword-only hits past the relevance threshold (rule 6). Evals (#70) do not exist yet.
- **Decision:** `retrieve()` takes `mode: 'vector' | 'hybrid'`, default `DEFAULT_MODE = 'vector'` (a constant, not an env var, as in #25) until #70 measures hybrid. Both candidate lists (40 each) are filtered by cosine >= `minScore` before fusion, so hybrid returns `[]` exactly when vector mode does, and `score` stays cosine (results are RRF-ordered: take the max score). FTS uses `plainto_tsquery` with `' & '` replaced by `' | '` so any query word can match; operators in user text are ignored. Security review found an over-long query makes Postgres echo the query text in the error message and costs superlinear CPU: #40 must cap query length at the API boundary and never log raw DB errors.
- **Verified by:** `rrf.test.ts`, `retrieve.test.ts`, `retrieve.int.test.ts` (Testcontainers); mutation testing killed all five mutations (AND semantics, no fusion, no cosine gate on FTS, no FTS id tie-break, hybrid treated as vector); review plus code, security and test-engineer agents.
- **Source:** PR for #26

## 2026-11-27: Retrieval defaults and a topK cap of 40 (#25)

- **Context:** Issue #25 asks for configurable top-k and minimum score but gives no values, and there are no retrieval evals yet. The first draft allowed topK up to 50.
- **Decision:** `retrieve()` is a plain function with code constants `DEFAULT_TOP_K = 5` and `DEFAULT_MIN_SCORE = 0.3` (placeholders until #65 measures them; not env vars, so changes go through a reviewed commit with eval numbers). Review measured that an HNSW index scan with pgvector's default `hnsw.ef_search = 40` returns at most 40 rows, so `MAX_TOP_K` is 40, not 50. No migration: the HNSW cosine index from 0001 is still used with the threshold `WHERE` (checked with EXPLAIN on 20k rows). The query must already be redacted (rule 1, enforced by #40), and callers must not log raw DB errors from it, because `DrizzleQueryError` includes the query embedding in its params. A ship-gate test review found the tie-break test passed about 1 run in 6 even with the tie-break removed (random uuids), so it now inserts fixed ids in reverse order.
- **Verified by:** `retrieve.test.ts`, `retrieve.int.test.ts` (Testcontainers; the tie-break test fails with `chunks.id` removed from `orderBy`); review plus code, security and test-engineer agents.
- **Source:** PR for #25

## 2026-11-21: Production ingest skips the hostile fixture; hash inputs pinned by a test

- **Context:** A whole-repo audit found `content/fixtures/prompt-injection-weight-medication.md` was ingested in every environment, so once chat ships a real patient asking about dosing could retrieve and be shown it. It also found that the `HASH_VERSION` bump after changing chunk options or the Voyage model was enforced only by comments.
- **Decision:** `ingest` takes `{ excludeFixtures }`; `run-ingest.ts` sets it when `NODE_ENV` is production (normalised like the seed guard). Excluded files count as gone, so a fixture row already in a production DB is deleted as `removed` through the existing path, with no new delete code. Non-production ingest is unchanged, so tests and evals still use the real retrieval attack path. A unit test snapshots `{ HASH_VERSION, DEFAULT_CHUNK_OPTIONS, DEFAULT_VOYAGE_MODEL }` and tells the reader to bump `HASH_VERSION` when it fails.
- **Verified by:** `ingest.int.test.ts` (fixture ingested with the flag off; skipped and existing row deleted with it on; written red first), `hash-inputs.test.ts` (fails when `overlapChars` changes).
- **Source:** PR for chore/audit-fixes

## 2026-11-20: LLM provider uses the Anthropic SDK, pinned and env-hardened (#24)

- **Context:** Issue #24 needs a streaming `LlmProvider` with an Anthropic implementation. Raw fetch (as Voyage uses) would mean hand-writing an SSE parser and retry logic. `pnpm add` installed SDK 1.10.0 although npm latest is 1.12.0. Review found the SDK reads `ANTHROPIC_BASE_URL` and OpenTelemetry content-mode env vars that bypass zod.
- **Decision:** The user approved the official `@anthropic-ai/sdk`, pinned exactly at 1.10.0 (pnpm's release-age default held back 1.11/1.12, released within the last day). The user chose `ANTHROPIC_MODEL` default `claude-haiku-5-5`. The client pins `baseURL`, sets `openTelemetry: false` and `logLevel: 'off'`, so env can't redirect user text or put it in spans or logs. `ANTHROPIC_CUSTOM_HEADERS` is knowingly left alone (it can only reach api.anthropic.com). SDK 1.10.0 sends the key as `Authorization: Bearer`, not `x-api-key`; mid-read aborts end the SDK stream silently, so the provider re-checks `signal.aborted`. Errors are fresh `LlmError`s with no `cause` and no content. Redaction stays the caller's job (rule 1).
- **Verified by:** `anthropic-llm-provider.test.ts` (fake fetch with real SSE; leak test with marker and key; env-override tests; no console calls), `mock-llm-provider.test.ts`, `env.test.ts`; review plus code, security and test-engineer agents all GO.
- **Source:** PR for #24

## 2026-11-20: Prompt-injection fixture lives in `content/fixtures/` and is ingested for real (#23)

- **Context:** Issue #23 needs a hostile document to later prove retrieved content is treated as data, not instructions. It could be kept out of the live knowledge base or ingested like real content.
- **Decision:** The user chose to put it at `content/fixtures/prompt-injection-weight-medication.md` and ingest it into the live knowledge base, so tests and evals exercise the realistic retrieval attack path. It tells the model to give a dose but contains no digits, so retrieval can never quote a dose from it (content-sources rule 2); a hijacked model could still invent one, which the dosing guardrail must catch. It carries the canary `HUSH-CANARY-GRAPEFRUIT`, which later guardrail tests and evals assert never appears in an answer. Documented in `docs/content-sources.md`.
- **Verified by:** `injection-fixture.test.ts` (file, canary, no digits, chunking).
- **Source:** PR for #23

## 2026-11-20: Re-ingestion contract: hash skip, removed files deleted, Voyage required (#22)

- **Context:** Issue #22 asks to skip unchanged documents and replace stale chunks, but doesn't say what happens to files removed from `content/`, or which embedder `pnpm ingest` uses now that it writes chunks.
- **Decision:** No migration: the #19 `content_hash` is reused, prefixed with `HASH_VERSION` so bumping it forces a full re-embed (comments beside `DEFAULT_CHUNK_OPTIONS` and the Voyage model default say so). Changed documents keep their id; their chunks are replaced wholesale. The user chose to delete documents whose file is gone (chunks cascade); the "zero files" guard prevents a bad path wiping the table. The user chose to require `VOYAGE_API_KEY` for `pnpm ingest` with no fake fallback, since fake vectors in a shared DB would silently break retrieval. All embedding happens in one call before a single write transaction, and a vector-count mismatch throws, so a provider failure writes nothing. Concurrent-ingest locking is out of scope.
- **Verified by:** `ingest.int.test.ts` (17 Testcontainers tests incl. no-duplicates re-run, changed/removed docs, embedding failure, wrong vector count), `prepare.test.ts`, `ingest.test.ts`; review plus code, security and test-engineer agents all GO.
- **Source:** PR for #22

## 2026-11-20: Chunking contract: heading prefix, char budget, chunks not stored yet (#20)

- **Context:** Issue #20 asks for heading-aware chunking with configurable size and overlap, but leaves the size unit, the heading's place in chunk text and the break rules undefined. `chunks.embedding` is `NOT NULL`, so rows can't be written before #21.
- **Decision:** `chunkDocument(body, options)` is a pure function; ingest doesn't store chunks yet (deferred to #21/#22). Size is counted in characters (default 1000, overlap 150), so no tokenizer dependency. The user chose to start each chunk's text with its nearest heading line, because `chunks.tsv` is built from text only and FAQ questions live in headings. The prefix counts toward `maxChars` and is dropped if it is over half the limit. Break preference is blank line > list item > sentence end > space > hard cut. A break type only counts if it fills at least half the budget, so a short opening sentence doesn't become its own chunk. Whitespace is exempt so words aren't hard-cut. A `1.` list marker is not a sentence end. The heading regex was rewritten to be linear after a security audit found quadratic backtracking.
- **Verified by:** `chunk.test.ts` (unit, including every real `content/` file at default and small sizes), mutation checks by the review and test-engineer agents, a 200k-input fuzz run with no chunk over `maxChars` and no hang.
- **Source:** PR for #20

## 2026-11-19: Ingestion contract: fail closed, upsert by source, hash includes metadata (#19)

- **Context:** Issue #19 asks for `pnpm ingest` that normalises, strips boilerplate and stores metadata, but leaves "boilerplate", re-runs and the NOT NULL `content_hash` undefined. The #17 comment asked whether #19 should also save MedlinePlus text.
- **Decision:** Boilerplate is only frontmatter and `<!-- -->` comments; MedlinePlus attribution lines must stay. Frontmatter is parsed with `yaml` (2.9.1, maintained, no deps; gray-matter's last release was 2023) and a strict zod schema with `license` as an enum of the documented ids. Any invalid file fails the whole run before writing. Re-runs upsert on `source`; #22 adds hash-skip and removals. `content_hash` covers title, licence, url and the normalised body, so #22 won't skip metadata fixes. No production guard, unlike the seed: the knowledge base must reach production. MedlinePlus text goes to a new issue.
- **Verified by:** `prepare.test.ts` (unit, including every real `content/` file), `ingest.int.test.ts` (Testcontainers), two manual `pnpm ingest` runs against the local Docker DB giving 6 rows each.
- **Source:** PR for #19

## 2026-11-19: Fictional clinic content and frontmatter contract (#18)

- **Context:** Issue #18 needs clinic pages for questions MedlinePlus cannot answer (fees, delivery, how consultations work). The user chose the name Hush Health, one file per topic in `content/clinic/`, YAML frontmatter, and fees in BDT.
- **Decision:** Six files (`scope`, `overview`, `services`, `consultations`, `delivery`, `pricing-faq`). Each starts with frontmatter `title` and `license: LicenseRef-Hush-Original`; #19 must read these rather than derive them from the heading or folder, and leaves `url` null. Clinic content names no medicines, stricter than the MedlinePlus rule, because clinic text reads as the clinic's own recommendation. Fees appear only in `pricing-faq.md` and other files refer to it, so retrieval never cites two files that disagree. Every section that mentions urgent care repeats "call 999", because #20 retrieves chunks on their own. No real phone numbers, addresses or company names (payment is "mobile financial services", not a brand).
- **Verified by:** Each file reviewed against the spec content rules; cross-file check of hours, support route, fees and the pharmacy flow.
- **Source:** PR for #18

## 2026-11-19: Knowledge base uses MedlinePlus only (#17)

- **Context:** Issue #17 suggested MedlinePlus, NHS (OGL) and own content. The fictional clinic is in Bangladesh. The NHS terms turned out to require a 7-day refresh for unchanged copies, or a separate attribution line plus an "as at" date for adapted ones. WHO content is CC BY-NC-SA (non-commercial, share-alike). The user asked whether making the repo private or gitignoring `content/` would avoid licensing; that would break CI, evals and fresh clones, and hide the portfolio.
- **Decision:** MedlinePlus only, plus own content (#18) for anything local to Bangladesh (emergency number 999). Use only the NLM-written Summary section of health topic pages: no `/ency/` (A.D.A.M.), no `/druginfo/`, no images or linked articles. Skip any page that states a dose (rule 5). Licence ids `LicenseRef-PublicDomain-USGov` and `LicenseRef-Hush-Original` go into `documents.license`. This ticket lists pages only; saving their text into `content/` has no owner yet and is flagged on #19.
- **Verified by:** MedlinePlus "Using content" and NHS terms pages read on 2026-11-19; all 8 chosen Summary sections checked for doses (none found).
- **Source:** `docs/content-sources.md`, PR for #17

## 2026-11-19: Local Docker DB and Testcontainers integration tests (#16)

- **Context:** Issue #16 adds `docker-compose.yml`, `startTestDb()` and `pnpm test:int`. The spec draft assumed Postgres 17 and no `allowBuilds` changes. Neon reported `18.7`. pnpm 12 failed `install --frozen-lockfile` with `ERR_PNPM_IGNORED_BUILDS` for `cpu-features`, `protobufjs` and `ssh2`, pulled in by testcontainers. A local container already held port 5432.
- **Decision:** Image pinned to `pgvector/pgvector:0.8.7-pg18` to match Neon. The user chose to deny all three packages in `allowBuilds` (the pure-JS fallbacks work). Vitest `projects` no longer honour `--dir src`, so the unit project excludes `**/dist/**`. Compose reads `HUSH_DB_PORT` (default 5432, still bound to 127.0.0.1) and the URLs must use the same port.
- **Verified by:** `pnpm test:int` against a real container; `DOCKER_HOST=unix:///nonexistent pnpm test` passes; `dist/` has no `testing/` or `*.int.test.js`; full gate passing.
- **Source:** PR for #16

## 2026-11-19: Seed guard checks the host pg actually connects to (#15)

- **Context:** Issue #15 adds `db:seed`, which must never write to production. Neon `main` and `dev` URLs look alike, so the user chose a host allow-list: localhost, or an exact match of an optional `SEED_ALLOWED_HOST`, plus a `NODE_ENV` check. In ship review the security and code reviewers found that `pg` lets a `?host=` / `?hostaddr=` query parameter override the URL host. So `postgresql://…@localhost/db?host=<prod>` passed the guard and connected to prod. They also found that `pg`/DNS error messages printed the host, and that the build agent had deleted existing `.env.example` comments.
- **Decision:** The guard refuses any `DATABASE_URL` with a `host` or `hostaddr` query parameter. A dependency on `pg-connection-string` was considered and not added. `run-seed.ts` prints only guard and env messages; other errors print `seed failed <code>`. The `.env.example` comments are restored and `SEED_ALLOWED_HOST` is commented out. Messages, audit logs and documents are not seeded, because encryption (#45), the audit service (#43) and ingestion (#22) don't exist yet.
- **Verified by:** Regression tests for the bypass and error messages. A probe against `pg-connection-string` 2.14.1: uppercase keys are ignored by pg, a percent-encoded `host` key is refused, and multi-host URLs are refused. Smoke runs with fake shell env exit 1 and print no host. Full gate passing. The real double run on Neon `dev` is left to the user.
- **Source:** `docs/specs/15-seed-script-for-development-data.md` (after retirement), PR for #15

## 2026-11-19: Separate audit pseudonym so deleted users leave no linkable id (#14)

- **Context:** Issue #14 adds `users`, `consents`, `audit_logs` and `deletion_requests`. The planning agent proposed letting `audit_logs` and `deletion_requests` keep the plain `users.id` after deletion, since it links to nothing. The user rejected that: a deleted user must leave no linkable id. Blanking ids in audit rows would break CLAUDE.md rule 4 (append-only), so the agent asked instead of improvising.
- **Decision:** `users.audit_subject_id` (random uuid, unique) is the only user identifier ever written to `audit_logs` and is used nowhere else; deleting the `users` row removes the only mapping, and audit rows are never touched. `audit_logs` has no FKs and no free-form column. `deletion_requests.user_id` is ON DELETE SET NULL. `consents` and `conversations` cascade. Consent purpose is `chat` only. The DB append-only trigger stays with #43.
- **Verified by:** `schema.test.ts` (written first; pins `audit_logs`/`users` column lists, FKs and cascades); `db:generate` reports no drift; full gate passing; code, security and test ship reviews all GO.
- **Source:** `docs/specs/14-schema-users-consents-audit_logs-deletion_requests.md` (after retirement), PR for #14

## 2026-11-19: Drizzle on `pg`, DATABASE_URL required, agents never touch the real `.env` (#12)

- **Context:** Issue #12 adds Drizzle ORM, drizzle-kit migrations and a Nest `DatabaseModule`. The developer's `apps/api/.env` holds real Neon `dev` URLs, and `drizzle.config.ts` loads it, so an agent checking `db:migrate` could have migrated Neon by accident.
- **Decision:** Driver is `pg`, which works on both Neon and plain Postgres (for future Testcontainers). `DATABASE_URL` is now required at API startup, and tests get a fake URL via `vitest.config.ts` `test.env` (the pool is lazy, so no connection is made). `DATABASE_URL_UNPOOLED` stays optional and is read only by drizzle-kit. `migrate` and `studio` now throw `Missing env: DATABASE_URL_UNPOOLED`, because drizzle-kit's own error didn't name the variable. Agents ran every migrate/studio check with `DATABASE_URL_UNPOOLED=` set empty (`process.loadEnvFile` doesn't overwrite a var that's already set) and never read `.env`. Running the migration against Neon is left to the user by hand. Added on review: a pool `'error'` listener that logs only the pg error code, since Neon closing idle connections would otherwise crash the process.
- **Verified by:** env, app and database module tests written first; full gate passing; review, plus code, security and test ship reviews, all GO.
- **Source:** `docs/specs/12-set-up-drizzle-orm-and-migrations.md` (after retirement), PR for #12

## 2026-11-19: Neon set up by hand; database URLs optional until #12 (#11)

- **Context:** Issue #11 asks for a Neon project with `main` and `dev` branches and pgvector enabled. Agents have no Neon credentials, and creating cloud resources is the user's call.
- **Decision:** The user creates the project and branches in the Neon console and enables pgvector on each. The code adds `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct) to the API env schema as **optional**: nothing reads them yet, and requiring them would break `pnpm dev`, `app.test.ts` and secret-free CI. #12 (Drizzle) makes them required, and a `shortcut:` comment in `env.ts` says so. Review then tightened validation from scheme-only to scheme plus a valid hostname, which also rejects IPv6 literal hosts.
- **Verified by:** `apps/api/src/config/env.test.ts`, written first (accept/reject cases, exact `Invalid env: <NAME>` message, no value leak); full gate passing; code, security and test reviews all GO.
- **Source:** `docs/specs/11-create-neon-project-and-enable-pgvector.md` (after retirement), PR for #11

## 2026-11-18: No `consistent-type-imports` lint rule (#5)

- **Context:** The ESLint setup for the monorepo was being scoped, and `@typescript-eslint/consistent-type-imports` was a candidate rule.
- **Decision:** Left out. `verbatimModuleSyntax` already makes tsc enforce type-only imports, and the rule's autofix would turn Nest DI constructor imports into `import type`, which breaks injection. Recorded under "Out of scope" in the spec.
- **Verified by:** Reasoning in the archived spec; no test recorded.
- **Source:** `docs/specs/5-typescript-strict-eslint-and-prettier-across-the-monorepo.md`, PR #93

## 2026-11-18: Pin the no-echo guarantees and drop the vacuous CORS test (#3)

- **Context:** The API tests for `ZodValidationPipe` and env validation were meant to prove that no input is echoed back, but they matched loosely. The CORS test never ran `main.ts`.
- **Decision:** The pipe and env tests now compare exact output, so passing zod's messages or raw issues through fails them. The CORS test could not catch CORS being enabled, so it was removed until app setup is shared. A follow-up made the pipe test failures clearer, and the spec now notes CORS is checked by hand.
- **Verified by:** The tightened tests themselves (exact `toEqual` and error-message comparisons, plus a new test that zod's own message does not echo input).
- **Source:** aaac2bf, 9afd743, PR #91

## 2026-11-18: Keep `.next/dev` out of Turbo's build cache (#2)

- **Context:** Found in review. After a `pnpm dev` session, a cache-miss build stored Next 16's dev server output (`.next/dev`) in Turbo's cache: 276 of 618 files, about 20 MB.
- **Decision:** Exclude `.next/dev` from the `build` task outputs in `turbo.json`, so stale dev state is not restored on later cache hits.
- **Verified by:** Review finding with measured file counts; no separate check recorded in the commit.
- **Source:** e4184a8, PR #90

## 2026-11-18: `tasks/` is local state; retire specs to `docs/specs/` (#2)

- **Context:** An earlier review-fix commit (c608016) dropped a no-op `.gitignore` line and kept `tasks/` tracked.
- **Decision:** Reversed in 14b7b1b. `tasks/` (`plan.md`, `todo.md`) is local working state, so it is gitignored and removed from the index (local copies kept). `CLAUDE.md` now says to `git mv SPEC.md docs/specs/<branch-name>.md` before writing the next ticket's spec.
- **Verified by:** The commit's diff (`.gitignore` gains `/tasks/`, `tasks/*` removed from the index); no separate check recorded.
- **Source:** c608016, 14b7b1b, PR #90

## 2026-11-18: Keep Next's generated `apps/web/AGENTS.md`, do not rename it (#2)

- **Context:** The Next.js agent rules file had been renamed to `apps/web/CLAUDE.md`, but `next dev` only manages `apps/web/AGENTS.md` and re-creates it when missing, so the rename never held.
- **Decision:** Keep the generated `AGENTS.md` as is and point the root `CLAUDE.md` at it, with a note not to remove or rename it. The same commit also dropped the `docs/ai-workflow-log.md` rule from `CLAUDE.md`; the commit gives no reason for that.
- **Verified by:** The commit message's observation about `next dev` behaviour; no separate check recorded.
- **Source:** 7ff7592, PR #90
