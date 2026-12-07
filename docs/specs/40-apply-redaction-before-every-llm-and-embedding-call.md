# Spec: Apply redaction before every LLM and embedding call

## Objective

CLAUDE.md rule 1: all user text goes through PII redaction before it reaches an LLM, embedding provider, tracing service or log. #38 built `redact()` and #39 tested it exhaustively, but nothing calls it yet. The chat pipeline sends the patient's message to Voyage (query embedding in `retrieve()`) and Anthropic (`buildAnswerPrompt` + `LlmProvider.stream`) as typed. This ticket puts `redact()` into the chat pipeline at one choke point, so neither provider, the database nor any log ever sees the raw text, and proves it with integration tests against recording provider mocks.

Related tickets, kept out of scope here:

| Ticket     | Covers                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------- |
| #41        | Consent guard and identity on the chat controller.                                                      |
| #45        | Field-level encryption of message content in `MessageRepository`.                                       |
| #49 to #51 | Input classifier, emergency flow, refusal templates. Whichever of these lands last mounts `ChatModule`. |
| #52        | Output check that blocks answers echoing detected PII (uses `Redaction.mapping`).                       |
| #68        | PII leakage-rate evals.                                                                                 |
| #73, #74   | pino logging with field redaction, tracing.                                                             |

**Acceptance criteria (from issue #40):**

- [ ] Redaction runs as a mandatory step in the chat pipeline
- [ ] Applies to query embedding and LLM prompt
- [ ] Integration test asserts the provider mock never receives raw PII

Added, with reason:

- [ ] The stored user message is the redacted text. Reason: the repository already documents this as the #40 decision (#28 spec, open question 5), the DB is a hosted third party (Neon) with no field encryption until #45, and keeping raw text anywhere would make the "no raw PII leaves the request" guarantee untestable.
- [ ] No raw PII in any log line on the chat path, including error paths. Reason: rule 2; the existing "never logs message content" tests are extended with PII inputs.

**What exists today (checked in the code):**

| Piece                                                               | State                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `redaction/redact.ts`                                               | `redact(input): Redaction` with `text`, `mapping` (a `PiiMapping` that prints and serialises as redacted), `counts`. Categories `EMAIL`, `PHONE`, `NRIC`, `DOB`, `NAME`. Pure, never throws, never logs.                                                                              |
| `ChatController.post`                                               | Validates the body with `chatRequestSchema`, resolves the conversation, hijacks the reply, iterates `chat.handle(conversationId, body.message, signal)`. Passes the raw message.                                                                                                      |
| `ChatService.handle(conversationId, message, signal)`               | The whole pipeline: `insertUserMessage(message)` → `meta` → `retrieve(db, embedder, message)` → (no chunks: no-answer) → `buildAnswerPrompt(message, found)` → `llm.stream` → citations → `finish`. Doc comment says "`message` must already be redacted (#40)"; nothing enforces it. |
| `retrieve`, `buildAnswerPrompt`, `LlmProvider`, `EmbeddingProvider` | Each documents "input must already be redacted (rule 1)" and does not redact itself. #27 chose one upstream choke point over redacting in each.                                                                                                                                       |
| `MessageRepository`                                                 | Doc comment: "The stored user text is the redacted text (#40). Plaintext at rest until #45." Stores whatever it is given.                                                                                                                                                             |
| `MockLlmProvider`, `FakeEmbeddingProvider`                          | Both record every call (`calls`), so tests can inspect exactly what each provider received.                                                                                                                                                                                           |
| `ChatModule`                                                        | Not imported into `AppModule`; `app.test.ts` asserts `POST /chat` is 404. Comment lists #40, #41, #49 to #51 as the gate.                                                                                                                                                             |
| Logging                                                             | `ChatService` and `ChatController` log conversation id, error class, citation reason and masked ids only. Tests spy on Logger and console and assert a marker never appears.                                                                                                          |

## Decisions

- **Choke point: the first statement of `ChatService.handle`.** `handle` is the pipeline, and every path to the embedder, the LLM and the DB goes through it. It takes the raw text and redacts before anything else runs:

  ```ts
  async *handle(conversationId: string, rawMessage: string, signal: AbortSignal) {
    const { text: message } = redact(rawMessage); // rule 1: nothing below sees rawMessage
    ...
  ```

  `rawMessage` is used on that line only; everything after it (`insertUserMessage`, `retrieve`, `buildAnswerPrompt`, logs) uses `message`, as today. The controller is unchanged and keeps passing `body.message`. So any caller of `handle` (the controller today, guardrails and evals later) gets redaction for free and cannot opt out. Redacting in the controller instead was rejected: a second caller of `handle` would skip it.

- **No branded `RedactedText` type.** It would mean changing the signatures of `retrieve`, `buildAnswerPrompt` and the provider interfaces (also used by ingestion with KB content, which must not be redacted) for a guarantee the single choke point plus the integration test already give. Revisit if a second pipeline that takes user text appears.
- **`redact` is called directly, not injected.** It is a pure function with no dependencies (#38 decision). Tests exercise the real redactor, which is what the privacy guarantee needs.
- **The mapping is dropped.** Only `text` is used. `mapping` is not stored, logged, passed on or kept past the call. #52 will need it for the output echo check and can widen the destructuring then. No `restore()`: the answer reaches the patient with any placeholders the model wrote (#38 decision).
- **Placeholders are numbered per message.** The prompt is single-turn (#28), so cross-message stability buys nothing yet.
- **Stored user message = redacted text** (see acceptance criteria). Consequence: conversation history, the `/my-data` export (#36) and anything reading `messages` later show `[NAME_1]` etc. where the patient typed PII. Accepted for privacy; flagged in open questions.
- **Redaction counts are not logged or stored in this ticket.** `counts` is safe to log under rule 2 (categories and numbers only), but no consumer needs it yet and there is no column for it. #73 (structured logging) or #68 (evals) can add a `categories=` field.
- **Typed placeholder lookalikes** (`[EMAIL_1]` typed by the patient) are plain text: nothing here reads `mapping` keys out of text, so nothing to do.
- **Length:** validation stays on the raw input (`CHAT_MESSAGE_MAX`). Redacted text can be slightly longer (`a@b.co` → `[EMAIL_1]`); no re-validation, the prompt has ample room.
- **Doc comments updated** to say redaction happens in `handle`: `ChatService.handle`, `chat.module.ts` (drop #40 from the gate list), the `app.test.ts` test name, and CLAUDE.md's "Built today" paragraph. `retrieve`, `buildAnswerPrompt` and the provider interfaces keep their "must already be redacted" contract.

**Out of scope:** mounting `ChatModule` in `AppModule` (waits for #41 and #49 to #51); consent (#41); encryption at rest (#45); guardrails (#49 to #51; they will plug into `handle` after the redact line and see redacted text); output PII-echo check (#52); leakage evals (#68); structured logging and tracing (#73, #74); new PII categories or detector changes (#38/#39 territory); conversation history in the prompt.

## Risk

**High-risk under CLAUDE.md (redaction, rule 1).** Tests are written first and the PR calls it out. What can go wrong:

- A path reaches a provider or the DB with raw text. Mitigation: one choke point at the top of `handle`; integration tests inspect every call each recording mock received, and every stored row, for every PII category, on the grounded, no-answer and error paths.
- A test that passes because the fixture holds no detectable PII. Mitigation: the test first asserts `redact(fixture).counts` is non-zero for every category it claims to cover.
- Heuristic misses (#38 known limits, e.g. names without a cue) still leak. Not fixable here; the tests use formats the redactor catches, and #68 measures real leakage. The PR states this.
- Retrieval quality drops slightly when PII-like non-PII is redacted (`I'm Fine`, `3000-4000 IU`). Accepted (#38/#39). `pnpm eval` does not exist yet, so no before/after numbers; say so in the PR.

## Design

### Files

| File                                              | Change                                                                                                                             |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/chat/chat.service.ts`               | `handle(conversationId, rawMessage, signal)`: first statement `const { text: message } = redact(rawMessage)`; doc comment updated. |
| `apps/api/src/chat/chat.service.int.test.ts`      | New `describe('redaction (rule 1)')` block (see testing strategy); PII input added to the "never logs" test.                       |
| `apps/api/src/chat/chat.int.test.ts`              | One HTTP-level test: PII message through `POST /chat`, both mocks and the stored row checked; PII added to the "never logs" test.  |
| `apps/api/src/chat/testing/pii-fixtures.ts` (new) | Fictional PII values per category and messages built from them, shared by both int test files.                                     |
| `apps/api/src/chat/chat.module.ts`                | Comment: gate is now #41, #49 to #51.                                                                                              |
| `apps/api/src/app.test.ts`                        | Test name: drop "redaction (#40)". Assertion unchanged (still 404).                                                                |
| `CLAUDE.md`                                       | "Built today": chat module redacts user text before embedding, prompting and storage; still unmounted until #41 and #49 to #51.    |

No new dependency, env var, migration, endpoint or shared-schema change. `ChatController` is unchanged.

### Code style

```ts
// pii-fixtures.ts: fictional values only; each must be caught by redact() (asserted in the test)
export const PII = {
  EMAIL: ['jane.tan@example.com'],
  PHONE: ['+65 9123 4567', '+44 20 7946 0958'],
  NRIC: ['S1234567D'],
  DOB: ['3 March 1990'],
  NAME: ['Tan Wei Ming', 'Sarah Lim'],
} satisfies Record<PiiCategory, string[]>;

export const PII_MESSAGE =
  `My name is Tan Wei Ming, born on 3 March 1990, NRIC S1234567D. ` +
  `Email jane.tan@example.com or call +65 9123 4567 / +44 20 7946 0958. ` +
  `Dr Sarah Lim said to ask: what is the clinic opening hours marker-7f3a`;
```

## Commands

```bash
pnpm --filter @hush/api exec vitest run --project unit src/app.test.ts
pnpm --filter @hush/api exec vitest run --project int src/chat   # needs Docker
pnpm test:int
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy

Tests first. The pipeline needs Postgres (`retrieve` queries pgvector), so pipeline tests are Testcontainers integration tests (`startTestDb`), matching the existing `chat.service.int.test.ts` and `chat.int.test.ts`. Unit-level coverage of detection is the existing `redaction/*.test.ts` suite from #38/#39. Mocks: `MockLlmProvider` and `FakeEmbeddingProvider`, which record calls. Fictional data only.

"Contains no raw PII" means: for every value in `PII` (and, for phones, its digits-only form), `JSON.stringify(<recorded thing>)` does not contain it, case-insensitive.

**`chat.service.int.test.ts`, `describe('redaction (rule 1)')`:**

- **Fixture sanity:** `redact(PII_MESSAGE).counts` is at least 1 for every `PiiCategory`, and `redact(PII_MESSAGE).text` contains no `PII` value. (Guards against a fixture that tests nothing.)
- **Grounded path, all categories in one message:** seed a chunk whose text is `redact(PII_MESSAGE).text` (so `FakeEmbeddingProvider` passes the threshold on the redacted query and the LLM is actually called); run `handle(cid, PII_MESSAGE)`. Assert: the embedder received exactly one `query` call, equal to the redacted text, with no raw PII; the LLM received exactly one call whose `system` and `messages` contain no raw PII and do contain `[EMAIL_1]`, `[PHONE_1]`, `[NRIC_1]`, `[DOB_1]`, `[NAME_1]`; the stored user row's `content` equals the redacted text; no stored row contains raw PII; the stream ends in `done`.
- **Each category on its own** (`it.each` over `PiiCategory`, a short message with that category's values): embedder and LLM calls contain none of them.
- **No-answer path** (nothing seeded passes the threshold): embedder call has no raw PII; LLM not called; stored rows have no raw PII.
- **Error paths:** with an LLM that throws `LlmError`, and an embedder that throws `EmbeddingError` after recording its input: recorded inputs and stored rows have no raw PII; the `error` event carries a code only.
- **Never logs:** the existing "never logs message content" test also runs `PII_MESSAGE` through the grounded and error paths and asserts no `PII` value appears in any Logger or console call.
- Existing tests stay green unchanged (`QUESTION` has no PII, so `redact` returns it as is).

**`chat.int.test.ts` (real Fastify):**

- `POST /chat` with `{ message: PII_MESSAGE }` (chunk seeded with the redacted text): 200 SSE ending in `done`; the overridden `MockLlmProvider` and `FakeEmbeddingProvider` instances received no raw PII; the stored user row is the redacted text. This proves the controller path cannot bypass the choke point.
- The existing "never logs" test also posts `PII_MESSAGE`.

`chat.int.test.ts` currently builds `FakeEmbeddingProvider` inline in `build()`; keep a reference to it so the test can read `calls`.

## Boundaries

- Always: tests first; fictional PII only; redaction as the first statement of `handle`; assert fixtures are actually detected; log ids and categories only.
- Ask first: storing or logging the mapping or counts; changing provider or `retrieve` signatures; changing `redact()` detectors; mounting `ChatModule`.
- Never: pass `rawMessage` anywhere past the redact line; persist, log or send the mapping; put real PII in tests; weaken or skip an existing test; mount `ChatModule` in `AppModule`.

## Success criteria

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` and `pnpm test:int` pass.
- Every case in the testing strategy has a test, and the new redaction tests fail if the redact line is removed (check once by hand during the build).
- `ChatService.handle` redacts before any DB write, embedding or LLM call; nothing after the redact line references the raw message.
- `POST /chat` still returns 404 in `AppModule`.
- The PR notes: high-risk (redaction, rule 1); stored user text is redacted; mapping dropped and counts not logged; #38 heuristic limits still apply; no eval numbers because `pnpm eval` does not exist yet.

## Open questions

None blocking. Decided here, change before the build if you disagree:

1. **Store redacted text, not raw.** The patient's own history and `/my-data` export will show placeholders. The alternative (raw text stored, encrypted by #45) would keep a faithful record for the patient but means raw PII sits in Neon in plaintext until #45 lands.
2. **Redaction counts are not logged** in this ticket (left for #73 / #68).
3. **Guardrails (#49 to #51) will see redacted text.** Fine for emergency, diagnosis and dosage cues (none are PII categories), but those tickets should confirm their classifier works on placeholdered input.
