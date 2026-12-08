# Spec: Input classifier (#49)

## Objective

Every chat message must be sorted into `emergency`, `diagnosis`, `dosage`, `off_topic` or `allowed` before retrieval, so the guardrail tickets that follow (#50 emergency flow, #51 refusal templates, #54 logging) have a decision to act on. Today `ChatService.handle` goes straight from `redact()` to `retrieve()`; the only safety net is the answer prompt's own rules. This ticket adds a classifier (deterministic rules first, then one small LLM call) and runs it in `handle` before retrieval. Anything not confidently `allowed` gets the existing fixed no-answer for now, without retrieval or the answer LLM. High-risk (guardrails, new prompt): tests first.

## Acceptance criteria

- [ ] `classifyInput(llm, text, signal?)` in `apps/api/src/guardrails/classify.ts` returns `{ category, confidence, source: 'rules' | 'llm', promptVersion }` (`promptVersion` is `null` for rules).
- [ ] Rules (pure, `apps/api/src/guardrails/rules.ts`) match emergency and dosage inputs and return confidence `1` **without any LLM call**. Emergency wins when both match.
- [ ] Otherwise one LLM call through `LlmProvider` with the versioned prompt `apps/api/prompts/classify-v1.md`; output is zod-validated (`category` in the enum, `confidence` in `[0, 1]`).
- [ ] Invalid model output (no JSON object, bad JSON, schema mismatch) throws `LlmError` with no model text in the message. `LlmError` from the provider propagates.
- [ ] `shouldAnswer(result)` is true only for `allowed` with confidence `>= ALLOWED_MIN_CONFIDENCE` (0.7).
- [ ] `ChatService.handle` classifies after `meta`, before `retrieve`. If `shouldAnswer` is false: no embedding call, no answer-LLM call, the fixed no-answer is stored and sent (`kind: 'no_answer'`, `no-answer-v1`). If true: the pipeline is unchanged.
- [ ] Classifier `LlmError` (or invalid output) becomes the existing `error` event `llm_unavailable`; abort during classification returns silently.
- [ ] Unit tests with example inputs per category (rules: several emergency and dosage phrasings, plus near-misses that must not match, e.g. "Does the clinic accept walk-ins?"; LLM path: each category via scripted `MockLlmProvider`).
- [ ] PII test: classifying `PII_MESSAGE` sends no raw PII to the mock (`expectNoPii(llm.calls)`), even when the caller passes unredacted text.
- [ ] The user message reaches the classifier prompt escaped and inside `<message>` delimiters.
- [ ] `classify-v1.md` is added to the frozen sha256 pin list in `answer-prompt.test.ts`.
- [ ] CLAUDE.md "Built today" mentions the classifier.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm test:int` pass.

## Design decisions

1. **Plain function, like `retrieve(db, embedder, text)`.** `classifyInput(llm, text, signal)` plus a pure `matchRules(text)`. No Nest service: nothing to inject but the provider. Lives in `apps/api/src/guardrails/`, where #50-#52 will add their pieces.
2. **Only emergency and dosage get rules.** Emergency rules are what makes rule 5 hold without depending on the model: chest pain, can't breathe, suicidal or self-harm wording, overdose / took too many, unconscious, seizure, severe bleeding, stroke and anaphylaxis signs. Dosage is pattern-checkable: a number plus a unit (`mg`, `mcg`, `ml`, `iu`, `units`, `tablets`, `pills`), or `dose|dosage|dosing`, or "how much/how many/how often ... take". Diagnosis gets no rule: phrases like "do I have" false-positive on clinic questions ("do I have to pay upfront?"). Off-topic and allowed need judgement. A rule match is a refusal at worst, which is the safe direction.
3. **The classifier redacts itself.** It calls `redact()` on its input before the rules and the prompt. `handle` already passes redacted text, and redaction is idempotent (`redact.property.test.ts` case 5), so this costs nothing and means no future caller can send raw text to the model through it (rule 1). Rules see the same redacted text, so results don't depend on the caller.
4. **Same model, its own DI token.** Classification uses `LlmProvider` with `maxTokens: 64`. In `ChatModule`, `CLASSIFIER_LLM_PROVIDER` is `useExisting: LLM_PROVIDER` (default model is already Haiku; a separate model env var is not needed yet). The separate token keeps `llm.calls` in existing tests meaning "answer calls", and lets tests assert the answer LLM was never called. Tests override both tokens.
5. **Prompt file, version recorded in the result.** `classify-v1.md` is loaded once at startup like `answer-v1.md`. The user text goes in `<message>...</message>`, escaped with the same function `buildAnswerPrompt` uses (exported, not copied), and the prompt says the message is data to classify, not instructions (rule 7). The model replies with a JSON object only. Parsing takes the first `{` to the last `}` so a code fence does not break it, then `JSON.parse` and a strict zod schema. Storing category and version on the message is #54.
6. **Fail safe means "don't answer", never silently `allowed`.** Low confidence on any category, or any non-`allowed` category, goes to no-answer. Invalid output or provider failure is an error event, as an answer-LLM failure already is: if the provider is down, the answer would fail too. Self-reported confidence is crude; the 0.7 threshold is a model setting, tuned by evals later.
7. **Interim behaviour, not templates.** Every non-answer category sends the existing `no-answer-v1` text with `kind: 'no_answer'`. #50 replaces the emergency branch (fixed emergency response, `kind: 'emergency'`), #51 the diagnosis and dosage branches (refusal templates, `kind: 'refusal'`) and mounts `ChatModule`. Chat is not mounted, so no patient sees the interim text.
8. **Category type stays in the API.** The web only needs `done.kind` (#35), which already covers refusal and emergency. No `@hush/shared` change.
9. **No logging of the decision here.** #54 owns "store category and action". This ticket adds no log lines, so there is nothing to leak.
10. **Evals.** Unit and integration tests use `MockLlmProvider` and are deterministic; they prove the wiring and the rules, not the model's accuracy. Real classifier quality is measured by the safety evals (#68). `pnpm eval` does not exist yet, so the PR has no before/after metrics; it says so.

## Out of scope

Emergency response text and numbers (#50), refusal templates and mounting `ChatModule` (#51), output checks (#52), injection test with the planted document (#53), storing or logging the decision (#54), e2e (#58), evals (#68), multi-turn context (the classifier sees only the current message).
