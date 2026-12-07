# Spec: PII redaction module

## Objective

CLAUDE.md rule 1: all user text goes through PII redaction before it reaches an LLM, embedding provider, tracing service or log. That module does not exist yet, and the chat module stays unmounted until it does. This ticket builds the **redaction module itself**: a pure function that finds PII in a string and replaces it with numbered placeholders like `[PHONE_1]`, plus the mapping back to the originals, which stays server-side.

Related tickets, kept out of scope here:

| Ticket | Covers                                                                                                               |
| ------ | -------------------------------------------------------------------------------------------------------------------- |
| #39    | Exhaustive tests: table-driven cases for every type, fast-check property tests, false-positive suite on health text. |
| #40    | Wiring: redaction as a required step in the chat pipeline (query embedding and LLM prompt), provider-mock test.      |
| #52    | Output check that blocks answers echoing detected PII (uses this module's mapping).                                  |
| #73    | pino logging with redaction of log fields.                                                                           |

**Acceptance criteria (from issue #38):**

- [ ] Emails, phone numbers (SG and international), dates of birth
- [ ] Singapore NRIC/FIN with checksum validation
- [ ] Names via heuristics or a lightweight library
- [ ] Placeholder mapping kept server-side only

**What exists today (checked in the code):**

| Piece               | State                                                                                                                         |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Redaction           | Nothing. No `redaction/` folder, no PII-related code in `apps/api/src`.                                                       |
| Chat input          | `chatRequestSchema` in `@hush/shared`: `message` trimmed, 1 to `CHAT_MESSAGE_MAX` (2000) chars. This caps redaction input.    |
| Pure-module pattern | `chat/citations.ts`: one exported pure function, doc comment, discriminated result, test beside it. This module follows that. |
| Test tooling        | Vitest `unit` project. No fast-check yet (#39 adds it).                                                                       |

## Decisions

- **Pure functions only, no Nest provider.** The module has no dependencies and no state, so there is nothing to inject. #40 imports `redact` directly. A provider can be added in #40 if it turns out to need one.
- **Location:** `apps/api/src/redaction/`, not `@hush/shared`. The mapping is server-only, and keeping the code out of the web bundle makes that structural.
- **API:**

  ```ts
  export type PiiCategory = 'EMAIL' | 'PHONE' | 'NRIC' | 'DOB' | 'NAME';

  export interface Redaction {
    /** Input with every detected value replaced by `[CATEGORY_n]`. */
    text: string;
    /** Placeholder -> first-seen original. Server-side only: never log, trace, persist in clear or send out. */
    mapping: ReadonlyMap<string, string>;
    /** Distinct values per category. Safe to log (categories and counts, no content). */
    counts: Readonly<Record<PiiCategory, number>>;
  }

  export function redact(text: string): Redaction;
  export function isValidNric(id: string): boolean;
  ```

  `mapping` is a `Map` subclass (`PiiMapping`) on purpose: `JSON.stringify` turns it into `{}` and `util.inspect` (so `console.log`, the Nest logger and test diffs) prints `PiiMapping(n entries, redacted)`, so accidentally logging the whole result does not leak values. The public type stays `ReadonlyMap<string, string>`. `counts` always has all five keys (0 when none found).

- **No `restore()`.** Nothing needs to put PII back into text yet. The answer goes to the patient with placeholders as written by the LLM, and #52 compares against `mapping` values directly. Adding `restore()` later is a few lines.
- **Placeholders:** `[EMAIL_n]`, `[PHONE_n]`, `[NRIC_n]`, `[DOB_n]`, `[NAME_n]`. `n` starts at 1 per category per `redact()` call, in order of first appearance. The same value seen again gets the same placeholder. "Same" uses a normalised key per category:
  - EMAIL: lowercased.
  - PHONE: digits only, with a leading SG `65` country code dropped, so `+65 9123 4567` and `91234567` match.
  - NRIC: uppercased, separators removed.
  - DOB: the matched date text, trimmed.
  - NAME: lowercased, whitespace collapsed.

  Numbering is per call. Keeping placeholders stable across messages in one conversation is for #40 to decide, if needed.

- **Detection order:** EMAIL, NRIC, PHONE, DOB, NAME. Each pass runs on the output of the one before, so an email's digits never get picked up as a phone number. No placeholder shape can match a later pattern.
- **EMAIL:** a practical `local@domain.tld` pattern (letters, digits, `._%+-` in the local part, dotted domain, TLD of 2+ letters). Not full RFC 5322.
- **NRIC/FIN:** prefixes S, T, F, G, M, then 7 digits and a check letter. `isValidNric` implements the checksum: weights 2,7,6,5,4,3,2; offset 4 for T and G, 3 for M; check letter from the ST, FG or M table. Known-valid vectors: `S1234567D`, `T1234567J`, `F1234567N`, `G1234567X`. The **M table must be confirmed against an authoritative source** while implementing (published versions vary in table order), and the M test vector worked out from it.
  - **Strict shape** (uppercase, contiguous, deliberately not word-bounded so an NRIC embedded in a longer run is still caught, e.g. `S1234567A`): **always redacted, whatever the checksum.** This fails closed: a mistyped NRIC is one character away from a real one and still identifies someone, and the shape is too specific to cause real false positives in health questions.
  - **Loose shapes** (lowercase, or a space or hyphen between parts, e.g. `s1234567d`, `S 1234567 D`, `S1234567-D`): **redacted only if the checksum is valid.** The checksum is what keeps these looser patterns from matching unrelated text.
- **PHONE:**
  - SG: optional `+65` / `(+65)` / `+65-`, then 8 digits starting 3, 6, 8 or 9, optionally split 4+4 by a space or hyphen (`9123 4567`, `6123-4567`). Bare `65` without `+` is not a country code (too ambiguous).
  - International: `+` and a 1 to 3 digit country code, then 7 to 14 more digits, with single spaces, hyphens or one pair of brackets allowed between digit groups (`+1 (415) 555-0132`, `+44 20 7946 0958`).
  - Not redacted: number runs without `+` that are not SG-shaped, so doses, counts, years and prices stay untouched.
- **DOB: only dates near a birth cue, not every date.** Health questions are full of dates that are not PII and are needed for a useful answer ("started finasteride on 3 March 2024", "since 01/06/2025"). Redacting all of them would hurt answers for little privacy gain, since a date without other identifiers points to no one.
  - Cues (case-insensitive): `born`, `DOB`, `D.O.B.`, `date of birth`, `birthday`, `birth date`.
  - A date is redacted when it follows a cue within the same clause, with up to 3 filler words between (`born on`, `DOB:`, `date of birth is`, `my birthday is on`).
  - Formats: `d/m/yyyy`, `d-m-yyyy`, `d.m.yyyy` (also 2-digit years), ISO `yyyy-mm-dd`, `3 March 1990`, `3rd Mar 1990`, `March 3, 1990`, `March 1990`, and a bare year (`born in 1990`).
  - Known limit: a date before the cue (`12/03/1990 is my birthday`) or with no cue is not redacted. Age (`I'm 34`) is not redacted: on its own it does not identify anyone.
- **NAME: heuristics, no library.** Name libraries (compromise and similar) add a large dependency with no Singapore-name coverage and still miss names that have no context. Cue phrases catch the common way patients introduce themselves or others. Three cue tiers:
  - **Strong** (`my name is`, `name:`, `call me`): the next 1 to 4 words are taken **whatever their case** (`my name is tan wei ming`). Stops at punctuation or a stopword (`and`, `i`, `im`, `but`, `from`, `here`, `with`, ...).
  - **Honorific** (`Dr`, `Dr.`, `Mr`, `Mrs`, `Ms`, `Mdm`, `Miss`, `Prof`): the next 1 to 4 **capitalised** words. Only the name is replaced, not the title (`Dr [NAME_1]`).
  - **Weak** (`I'm`, `I am`, `this is`): the next 1 to 4 **capitalised** words, and the first one must not be on a short denylist of common capitalised non-names after these cues (`Not`, `Worried`, `Sorry`, `Taking`, `Allergic`, `Pregnant`, `Diabetic`, `Male`, `Female`, `Singaporean`, ...).
  - A "word" is Unicode letters plus internal `'` or `-` (`O'Brien`, `Siew-Ling`, `José`), using the `u` flag and `\p{L}` / `\p{Lu}`. Malay and Indian name connectors inside a run are kept as part of the name: `bin`, `binti`, `binte`, `bte`, `s/o`, `d/o`, in any case (`Ahmad bin Ali`, `Ravi S/O Kumar`). **Connectors do not count toward the 4-word cap:** up to 4 name words are taken on each side of one connector, and a connector is never split (`S/O` is redacted whole or left whole). A single capital letter with an optional `.` is an initial and stays in the name (`my name is S. Kumar`). Overlapping name matches are merged into one span. Input is NFC-normalised and zero-width characters (U+200B to U+200D, U+FEFF) are stripped before detection. One newline is allowed after `name:` and after a DOB cue.
  - **Known limits, stated in the module doc comment:** names with no cue (`Tell Sarah I'm unwell`, a name signed at the end of a message), lowercase names after weak cues or honorifics, and names in non-Latin scripts are **not** caught. 4 or more spaces between name words, or more initials than the word cap, also end the run. Dotted initials without spaces (`S.K.`) count as one word. Words over 30 letters or with more than 3 hyphen or apostrophe parts end the name run (the rest of that word is still redacted). Weak cues will sometimes redact a capitalised non-name (`I'm Fine` gives `I'm [NAME_1]`). That is accepted: it costs a little answer quality and never leaks anything. #39's false-positive suite measures this, and #68 measures leakage.
- **Never throws, never logs.** `redact` takes any string, including empty, and returns. No `console`, no logger import, and the mapping is never stored in module state.
- **Known PHONE limits:** a bare `65` prefix with no separator (`6591234567`) and full-width digits are not redacted; to be tracked in #39.
- **Accepted PHONE false positives:** the SG 4+4 split fails closed, so `Vitamin D 3000-4000 IU` and `walk 8000 9000 steps` are redacted as phones. Accepted; to be tracked in the #39 false-positive suite.
- **Linear-time patterns.** Every regex has bounded repetition with no nested quantifiers over overlapping classes (no ReDoS). There is a timing test.
- **Text that already looks like a placeholder** (a patient typing `[EMAIL_1]`) is not PII and is left in the text. To keep the mapping unambiguous, numbering skips any `[CATEGORY_n]` that appears literally in the input (`[EMAIL_1] and jane@example.com` gives `[EMAIL_1] and [EMAIL_2]`), so `counts` still counts distinct detected values. #40 should treat unmapped typed placeholders as plain text, and keep this in mind if it ever adds `restore()`.

**Out of scope:** wiring into chat, embedding, tracing or logs (#40, #73, #74); exhaustive and property-based tests and fast-check (#39); output PII-echo check (#52); PII leakage evals (#68); addresses, postcodes, credit cards, bank accounts, passport numbers, medical record numbers, IP addresses and URLs (not in the issue; record as a follow-up if wanted); a Nest provider; `restore()`; placeholders stable across messages.

## Risk

**High-risk under CLAUDE.md (redaction, rule 1).** This module is the single control between patient text and every external service. What can go wrong: a missed PII type or format (a leak), the mapping escaping through logs or serialisation, or catastrophic regex backtracking on hostile input. Mitigations: tests written first; a guarantee test that no detected original survives in `text`; `Map` for the mapping; no logging in the module; a timing test. Heuristic name detection is not complete, and the PR description must say so plainly along with the limits above. Tests in this ticket cover the contract and each category; #39 adds the exhaustive and property-based suite. Nothing calls the module until #40, so no runtime behaviour changes in this PR.

## Design

### Files

| File                                     | Change                                                                                          |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `apps/api/src/redaction/nric.ts` (new)   | `isValidNric`, the strict and loose NRIC patterns.                                              |
| `apps/api/src/redaction/nric.test.ts`    | Checksum vectors and shapes.                                                                    |
| `apps/api/src/redaction/redact.ts` (new) | `redact`, `PiiCategory`, `Redaction`; email, phone, DOB and name patterns; numbering and reuse. |
| `apps/api/src/redaction/redact.test.ts`  | Contract, per-category, guarantee and timing tests.                                             |

No new dependency, env var, migration, endpoint or shared-schema change.

### Code style

```ts
/**
 * Replaces detected PII with `[CATEGORY_n]` placeholders. Pure, never throws, never logs.
 * The mapping holds raw PII: keep it in memory on the server; never log, trace or send it.
 */
export function redact(input: string): Redaction {
  const state = newState();
  let text = input;
  for (const detector of DETECTORS) text = detector(text, state); // EMAIL, NRIC, PHONE, DOB, NAME
  return { text, mapping: state.mapping, counts: state.counts };
}
```

## Commands

```bash
pnpm --filter @hush/api exec vitest run --project unit src/redaction
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy

Tests first, Vitest `unit` project, beside the source. Fictional data only (`example.com`, SG numbers like `9123 4567`, NRIC vectors above). This ticket proves the contract and each category; #39 owns the exhaustive tables, fast-check properties and the larger false-positive suite.

- **`nric.test.ts`:** each valid vector is `true`; changing the check letter makes it `false`; wrong prefix (`A1234567D`), wrong length and empty string are `false`; lowercase valid input is `true`; the M vector from the confirmed table.
- **`redact.test.ts`:**
  - **Contract:** empty string gives `text: ''`, empty mapping, all counts 0; text with no PII comes back unchanged; `counts` always has all five keys; `JSON.stringify(result.mapping) === '{}'`.
  - **EMAIL:** `email me at Jane.Doe+x@example.com` gives `[EMAIL_1]`; the same address in different case reuses `[EMAIL_1]`; a second address gives `[EMAIL_2]`.
  - **NRIC:** valid strict gives `[NRIC_1]`; strict with a bad checksum is still redacted; valid loose (`s1234567d`, `S 1234567 D`) redacted; loose with a bad checksum left alone.
  - **PHONE:** `91234567`, `9123 4567`, `+65 6123-4567`, `(+65) 81234567` redacted; `+65 9123 4567` and `91234567` in one message share `[PHONE_1]`; `+44 20 7946 0958` and `+1 (415) 555-0132` redacted; `take 2.5 mg twice`, `12345678` (starts with 1), `since 2019` and `$1200` left alone.
  - **DOB:** `born on 3 March 1990`, `DOB: 03/03/1990`, `date of birth is 1990-03-03`, `born in 1990` redacted; `started on 3 March 2024` and `since 01/06/2025` left alone.
  - **NAME:** `my name is tan wei ming` becomes `my name is [NAME_1]`; `Dr. Sarah Lim` becomes `Dr. [NAME_1]`; `I'm Aisha` redacted; `I'm worried` and `I'm Worried` left alone; `Ahmad bin Ali` after a cue is one `[NAME_1]`; `O'Brien` and `José` after cues redacted; the same name twice reuses `[NAME_1]`.
  - **Mixed:** a message with one of each type gives the expected text and `counts` all 1; the email in it is not also matched as a phone or name.
  - **Privacy guarantee:** for the mixed message and a few others, no `mapping` value appears in `text`, and every placeholder in `text` is a `mapping` key (and the reverse).
  - **Placeholder-like input:** `[EMAIL_1]` typed by the user is left alone and does not throw.
  - **Timing (ReDoS guard):** each of a `CHAT_MESSAGE_MAX`-length string of `a`, of digits with spaces, of `@.`, and of capitalised words after `my name is` redacts in under 250 ms.

## Boundaries

- Always: tests first; fictional PII in tests; bounded, non-nested regexes; fail closed on strict NRIC shapes; document the known limits in the module doc comment and the PR.
- Ask first: adding a dependency (a name or phone library, fast-check before #39); adding PII categories not in the issue; turning DOB detection into all-dates; moving the module into `@hush/shared`.
- Never: log, trace or serialise the mapping or matched values; put real PII in tests or fixtures; wire into chat or providers here (#40); weaken a test to make it pass.

## Success criteria

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
- Every case in the testing strategy has a test.
- `redact` and `isValidNric` are exported from `apps/api/src/redaction/` with the API above; nothing else in the app changes.
- No new dependency, env var, migration or endpoint.
- The PR notes: high-risk (redaction, rule 1), the name-detection limits, the DOB-only-near-cues and NRIC fail-closed decisions, and that wiring is #40 and exhaustive tests are #39.

## Open questions

None blocking. Decided here, change before the build if you disagree:

1. **DOB scope:** only dates near birth cues, not every date.
2. **Invalid NRIC checksum:** strict shapes are redacted anyway (fail closed); loose shapes need a valid checksum.
3. **Names:** cue-based heuristics, no library; known misses accepted and stated.
4. **No `restore()` and no Nest provider** until a consumer needs them.
