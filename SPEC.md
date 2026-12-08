# Spec: Emergency response flow (#50)

## Objective

When a message is classified `emergency`, Hush must answer at once with a fixed, versioned emergency response (call 999, plus a Bangladesh crisis / mental-health support line) and never generate an answer with the LLM. Today (#49) an emergency gets the generic `no-answer-v1` text with `kind: 'no_answer'`, which gives no number. This ticket replaces that branch in `ChatService.handle`. High-risk (guardrails, new fixed-response template): tests first.

**Issue criterion amended (user decision):** the clinic is in Bangladesh, so the Singapore numbers in the issue (995, SOS 1767) are not used. The emergency number is the existing `EMERGENCY_NUMBER` (`'999'`); the crisis line is a new constant whose service and number the user supplies (Open questions). The PR states this amendment.

## Acceptance criteria

- [ ] `packages/shared/src/emergency.ts` exports `CRISIS_LINE = { name: string; number: string; hours: string }` next to `EMERGENCY_NUMBER`; each constant has a one-line comment with its source and a `verified YYYY-MM-DD` date. `emergency.test.ts` pins both values exactly.
- [ ] `apps/api/prompts/emergency-v1.md` holds the response text; `apps/api/src/prompts/emergency.ts` exports `EMERGENCY_VERSION = 'emergency-v1'` and `EMERGENCY_TEXT` (read once at load, trimmed), same pattern as `no-answer.ts`.
- [ ] `emergency.test.ts` (api): version is `emergency-v1`; text equals the trimmed file, is non-empty, has no `[S` marker, and **contains `EMERGENCY_NUMBER`, `CRISIS_LINE.name` and `CRISIS_LINE.number`** imported from `@hush/shared`.
- [ ] `emergency-v1.md` is added to the frozen sha256 pin list in `answer-prompt.test.ts`.
- [ ] In `handle`, a verdict with `category === 'emergency'` (rules or LLM, **any confidence**) yields `meta` then `done` with `kind: 'emergency'`, `content: EMERGENCY_TEXT`, `citations: []`; no `token` events. The assistant message is stored with `EMERGENCY_TEXT` and `promptVersion: 'emergency-v1'`, no citations.
- [ ] On that path: no embedding call, no retrieval, no answer-LLM call. A rule match also makes no classifier-LLM call.
- [ ] Other non-answer verdicts (diagnosis, dosage, off_topic, low-confidence allowed) keep the #49 behaviour (`no-answer-v1`, `kind: 'no_answer'`). Allowed path unchanged.
- [ ] PII test: an emergency message containing `PII_MESSAGE` values stores and sends no raw PII, and the embedder and answer LLM get no calls.
- [ ] CLAUDE.md "Built today" mentions the emergency response.
- [ ] `pnpm lint && pnpm typecheck && pnpm test` and `pnpm test:int` pass.

## Design decisions

1. **Any `emergency` verdict wins, regardless of confidence.** Fail-safe: a false emergency costs one unneeded "call 999" message; a missed one could delay care. The check runs before `shouldAnswer`. Rules already return confidence 1.
2. **"Skips LLM generation entirely" means the answer LLM.** A rule-matched emergency makes no LLM call at all (rule 5 holds without the model). A message only the LLM classifier flags has, by definition, already had one classifier call; nothing is generated after it. If the classifier fails on a message no rule matched, it stays the existing `llm_unavailable` error (#49 decision 6); the rules are what cover the clear emergency phrasings.
3. **Literal numbers in the template, pinned to the constants by a test.** The template text is plain, readable, and frozen by its sha256, so `emergency-v1` always means exactly the text the patient saw (stored content and version agree). The test asserting the text contains `EMERGENCY_NUMBER` and `CRISIS_LINE` is the single-source guard: changing a constant without a new template version (`emergency-v2.md`) fails CI. Placeholder substitution was rejected: the same version could then mean different numbers.
4. **`finish()` takes the kind and version explicitly** instead of inferring `answered` from a null version. Smallest change that supports a third non-answer kind; no new abstraction.
5. **"Verify before launch" made concrete:** each constant carries `// <source>, verified YYYY-MM-DD` and the shared test pins the exact values, so a change is deliberate and reviewed. The PR checklist carries "numbers verified by the user on <date>". No new launch-checklist doc.
6. **Web: no change.** `EmergencyNotice` (#35) already renders `kind: 'emergency'` with `role="alert"`, the content (which carries the crisis line) and a `tel:` link to `EMERGENCY_NUMBER`. A second `tel:` button for the crisis line is out of scope.
7. **No logging, no decision storage.** Storing the category and action on the message is #54. The response is fixed text: nothing user-derived reaches logs.
8. **Replacing two #49 assertions is intended:** the "rule emergency" and "classifier says emergency" int tests currently expect `no-answer-v1`; #49 decision 7 planned this. The PR notes it.

## Out of scope

Refusal templates for diagnosis and dosage, and mounting `ChatModule` in `AppModule` (#51); storing or logging guardrail decisions (#54); output checks (#52); new emergency rules or classifier prompt changes; web changes (decision 6); evals (#68; `pnpm eval` does not exist yet, the PR says so); localisation (Bangla text).

## Open questions

1. **Which Bangladesh crisis / mental-health support line, and its exact number?** Not found in the repo; not guessed. Until the user answers, `CRISIS_LINE` cannot be written and the build task that adds it is blocked. **Verify before launch.**
2. Wording of `emergency-v1.md` (draft in the plan; the user approves it since it becomes frozen once merged).
