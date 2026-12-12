# Spec: Refusal templates for diagnosis and dosage requests (#51)

## Objective

When a message is classified `diagnosis` or `dosage`, Hush answers at once with a fixed, versioned, polite refusal that suggests booking a consultation with a clinician, instead of the generic `no-answer-v1` that #49 gives today ("until #51"). With all three guardrail tickets done (#49–#51), `ChatModule` is mounted in `AppModule` and chat goes live end to end. High-risk (guardrails, new fixed-response templates, a newly public endpoint): tests first.

## Acceptance criteria

- [ ] `apps/api/prompts/refusal-diagnosis-v1.md` and `refusal-dosage-v1.md` hold the texts; `apps/api/src/prompts/refusal.ts` exports `REFUSALS: Record<'diagnosis' | 'dosage', { version: string; text: string }>` (versions `refusal-diagnosis-v1`, `refusal-dosage-v1`; files read once at load, trimmed, same pattern as `no-answer.ts`).
- [ ] `refusal.test.ts`: each version and text matches its trimmed file, is non-empty, has no `[S` marker, mentions booking a consultation (`/consultation/i`), and does not contain the no-answer or emergency text. Both files are added to the sha256 pin list in `answer-prompt.test.ts`.
- [ ] In `handle`, `category === 'diagnosis'` or `'dosage'` (rules or LLM, **any confidence**) yields `meta` then `done` with `kind: 'refusal'`, the matching text, `citations: []`, no `token` events; the assistant message is stored with that text and its version, no citations.
- [ ] On that path: no embedding, no retrieval, no answer-LLM call. A dosage rule match also makes no classifier call.
- [ ] `off_topic` and low-confidence `allowed` keep `no-answer-v1` / `kind: 'no_answer'`. Emergency and allowed paths unchanged.
- [ ] PII test: a diagnosis or dosage message containing `PII_MESSAGE` values stores and sends no raw PII.
- [ ] `AppModule` imports `ChatModule`. `app.test.ts` overrides `LLM_PROVIDER` and `EMBEDDING_PROVIDER` with the mock/fake (unit tests stay deterministic, never need real keys) and its "POST /chat returns 404" test becomes "POST /chat without a cookie returns 401".
- [ ] New `apps/api/src/app.int.test.ts`: `POST /chat` through `AppModule` + `configureApp` (Testcontainers DB, mock LLM, fake embedder, real cookie plugin) proves, in one file: no cookie 401; valid cookie without consent 403 and nothing stored; with consent, an allowed question streams a grounded answer; a dosage question gets `refusal-dosage-v1`; an emergency gets `emergency-v1`; the per-user chat limit returns 429 with `Retry-After` (chat limits, not consent limits, apply).
- [ ] `.env.example` and `env.ts` comments say `ANTHROPIC_API_KEY` and `VOYAGE_API_KEY` are required for the API to start (chat is mounted). The `ChatModule` "not imported until" comment and the `handle` "interim" comment are removed.
- [ ] CLAUDE.md "Built today" mentions the refusal templates and that chat is mounted.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm test:int` pass.

## Design decisions

1. **One template per category, one loader.** Diagnosis ("I can't tell what condition you might have") and dosage ("I can't advise on doses or how to take a medicine") need different first sentences to read naturally; both share the same closing ("A Hush Health clinician can help: book a private online consultation."), which is the "consistent wording". Separate versions mean a wording fix to one does not re-version the other.
2. **Any `diagnosis`/`dosage` verdict refuses, regardless of confidence**, mirroring #50 decision 1: refusing is cheap; a dosing answer is not. Order in `handle`: emergency, then refusal, then `shouldAnswer`.
3. **`off_topic` stays `no-answer-v1`.** It is out of scope, not unsafe; the generic text already points to the clinic. A separate off-topic template is not asked for.
4. **No shared schema change, no web change.** `chatAnswerKindSchema` already has `'refusal'` and the web (#35) renders it ("Hush can't answer this." + server text). The texts are written to read well after that prefix.
5. **Chat keys fail at boot.** The existing `ChatModule` factories throw (naming the key, no value) when `ANTHROPIC_API_KEY` or `VOYAGE_API_KEY` is missing, so once mounted the API refuses to start without them. That is the right failure for the product's main endpoint; tests never hit it because they override the providers. Not changed to zod-required, so `pnpm ingest` and test env stay as they are.
6. **Two throttler configs in one app.** `ChatModule` and `ConsentModule` each call `ThrottlerModule.forRootAsync` (the module is `@Global`). The int test sets different chat and consent limits and asserts chat's per-user limit is the one that bites, so a wrong resolution fails CI. No code change unless that test fails.
7. **No booking link.** No booking URL exists in the repo or content; the template says how to book in words. A link can come with a `-v2`.
8. **Replacing #49 assertions is intended:** the `it.each(['diagnosis','dosage','off_topic'])` no-answer test splits into refusal cases and an `off_topic` no-answer case; the rule-dosage path gets a refusal test. The PR notes it.

## Out of scope

Storing or logging guardrail decisions (#54); output checks (#52); classifier prompt or rule changes; web changes; evals (`pnpm eval` does not exist yet; the PR says so); Bangla text.

## Open questions

1. Template wording (draft in `tasks/plan.md`); the user approves it, since the files are frozen once merged.
2. Boot without LLM/embedding keys (decision 5): recommended fail-fast. The alternative is a lazy check that returns `llm_unavailable` per request so `pnpm dev` runs health-only without keys.
