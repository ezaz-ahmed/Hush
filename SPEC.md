# Spec: E2E question answered with citations (#57)

## Objective

Extend the #55 Playwright harness so one e2e test asks a known question in the browser and sees a streamed, grounded answer with a citation marker and the source panel. This is the happy path through the real stack (Next rewrite, identity, consent, throttler, redaction, classifier, retrieval, prompt, citation check, SSE, web rendering), with mock LLMs and the fake embedder. Not high-risk: only the test-only e2e server (`apps/api/src/e2e/`, never in `dist/`) and `apps/web/e2e/` change; no production code, guardrail, prompt or redaction change.

## Acceptance criteria

1. On startup, after migrations and before listening, the e2e server runs the existing `ingest()` over the repo's `content/` with `FakeEmbeddingProvider` and `excludeFixtures: true`, into the test container. A failed ingest exits non-zero like any other startup error.
2. The e2e server's answer `MockLlmProvider` streams a fixed reply in several deltas that cites `[S1]` (for example `['A first consultation ', 'is priced in the pricing FAQ ', '[S1].']`). The classifier mock stays `classifierReplying('allowed')` (confidence 1).
3. New `apps/web/e2e/chat-citations.spec.ts`: go to `/chat`, click "I agree", type `How much does a Hush Health consultation cost?` into "Your question", send. Then assert:
   - the `POST /api/chat` response is 200 with `content-type: text/event-stream` (the answer is streamed, not one JSON body);
   - the answer text from the mock reply is visible;
   - a citation marker link named `Source 1: Hush Health pricing FAQ` is visible and its `href` targets the first source list item;
   - the "Sources" section lists `Hush Health pricing FAQ` with an excerpt.
4. The #55 smoke test still passes unchanged.
5. `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e` pass locally.

## Design decisions

- **Real content via the existing `ingest()`, not a hand-inserted chunk.** No new seed code, and the test exercises chunking and the real document title. Checked: with `FakeEmbeddingProvider` (bag of words), the question above scores about 0.54 against the pricing FAQ "How much does a Hush Health consultation cost?" chunk, well over `DEFAULT_MIN_SCORE` 0.3, and that chunk ranks in the top results. If content edits ever drop it below the threshold, the e2e fails with the fixed no-answer, which is the right signal.
- **Assert on the document title, not on which chunk is S1.** S1 is the best-scoring chunk; the top two are both from the pricing FAQ, so the title is stable while the exact chunk is not.
- **Fixtures excluded**, matching production ingest, so the planted prompt-injection doc cannot affect ranking.
- **repoRoot** is `new URL('../../../../', import.meta.url)` from `e2e-dist/e2e/server.js`, the same depth as `run-ingest.ts`.
- **One mock reply for every chat request.** The e2e server cannot vary replies per test; the citation `[S1]` is valid whenever retrieval returns at least one chunk, which every answered e2e question needs anyway. Later e2e tickets that need other replies can switch to a responder function.
- **"Streamed" is proven by the SSE response header plus the final rendered answer**, not by timing intermediate token renders, which would be flaky with an instant mock.
- No new dependencies, env vars or CI changes.
