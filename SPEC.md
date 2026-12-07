# Spec: Exhaustive unit tests for PII redaction

## Objective

#38 built `redact()` (`apps/api/src/redaction/`) with a contract-level test suite. This ticket makes that suite **exhaustive**: a table per PII category covering every documented format and edge case, fast-check properties proving that no detected PII survives, and a false-positive corpus of realistic health text proving normal questions pass through unchanged. It is a test-only ticket: product code changes only when a test exposes a bug, and then under the rule below.

Related tickets, kept out of scope here:

| Ticket | Covers                                                       |
| ------ | ------------------------------------------------------------ |
| #40    | Wiring redaction into the chat pipeline, provider-mock test. |
| #52    | Output check blocking answers that echo detected PII.        |
| #68    | PII leakage evals (real model behaviour, `evals/`).          |
| #73    | pino logging with field redaction.                           |

**Acceptance criteria (from issue #39):**

- [x] Table-driven tests for every PII type and edge case
- [x] Property-based tests with fast-check (no detected PII survives)
- [x] False-positive tests (normal health text left intact)

**What exists today (checked in the code before this ticket, baseline 211 passing tests in `src/redaction`; now 493):**

| Category / area | Implementation (`redact.ts`, `nric.ts`)                                                                                     | Already covered in `redact.test.ts` / `nric.test.ts`                                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| EMAIL           | Practical `local@domain.tld`, bounded; key lowercased.                                                                      | Basic, case reuse, second address, digits-in-email not a phone.                                                                                                                                            |
| NRIC/FIN        | Strict `[STFGM]\d{7}[A-Z]` always (fail closed, not word-bounded); loose (any case, space/hyphen) only with valid checksum. | `isValidNric` vectors for S/T/F/G/M, wrong letter, prefix, length. `redact`: S and T only; strict bad checksum; embedded; loose valid/invalid; reuse across shapes.                                        |
| PHONE           | SG 8 digits from 3/6/8/9 with optional `+65`/`(+65)`, 4+4 split; international `+` and 8-17 digits with separators.         | ~20 positive and negative cases incl. NBSP, en dash, `-`, `+1 415.555.0132`; documented 4+4 false positive.                                                                                                |
| DOB             | Only after a birth cue (≤3 filler words, one newline); 6 date shapes.                                                       | ~15 positive shapes, ~9 negatives (dates without cue, ages, cue then non-date).                                                                                                                            |
| NAME            | Strong / honorific / weak cue tiers, stopwords, denylist, connectors, initials, merging.                                    | ~90 cases: tiers, connectors, initials, whitespace, Unicode/NFC/zero-width, stopwords, merging, documented misses (`dr smith`, `Tell Sarah`) and `I'm Fine`.                                               |
| Contract        | Placeholders, mapping (`PiiMapping` hides values), counts, typed-placeholder skipping.                                      | Empty input, unchanged text, 5 count keys, JSON/inspect/String hide values, typed placeholders, 6 hand-written mixed messages with a "no literal survives" check, no console calls, 21 ReDoS timing cases. |

**Gaps this ticket fills:**

1. **No property-based tests**, and `fast-check` is not a dependency.
2. **No false-positive corpus.** Negatives are scattered per category; there is no realistic health-FAQ suite.
3. **Category tables are uneven**: missing cases include
   - EMAIL: subdomains, uppercase TLD, `_`/`%`/`-` in local part, email in `<>`/`()`/quotes, trailing `.` or `,`, two emails touching punctuation, not-an-email (`a@b`, `@handle`, `user@localhost`).
   - NRIC via `redact`: F, G and M prefixes, NRIC next to punctuation, lowercase strict-shape with bad checksum left alone.
   - PHONE: every SG leading digit (3/6/8/9) and a rejected one (1/2/4/5/7), `+65` with each separator, international with brackets in other positions, phone at start/end of text and next to punctuation, reuse across `(+65)` / `+65-` / bare forms.
   - DOB: each cue spelling (`DOB`, `D.O.B.`, `d.o.b`, `date of birth`, `birthday`, `birth date`, `born`) in mixed case, each date shape with 2- and 4-digit years, `Sept`/full month names, 4 filler words (rejected).
   - NAME: each honorific (`Mr`, `Mrs`, `Ms`, `Miss`, `Prof`) not yet tested individually; documented case-sensitive misses (`DR Tan`, `I AM Tan`) pinned as known-miss tests.
4. **Known limits from #38 marked "tracked in #39"** had no tests: bare `65` prefix (`6591234567`) and full-width digits for PHONE. Full-width digits are fixed (done); bare `65` is pinned as a known miss (see Decisions on earlier open questions).

## Decisions

- **Extend and restructure the existing files, no parallel suite.** `redact.test.ts` is reorganised into one `describe` per category whose positive and negative cases are `it.each` tables, absorbing the current "review regressions" and "ship-check regressions" blocks into the category they test. Every existing case is kept (moved, not deleted or weakened). Moving cases is allowed; dropping one needs a stated reason in the PR.
- **New files, beside the source:**
  - `redact.property.test.ts`: fast-check properties.
  - `redact.false-positive.test.ts`: health-text corpus.
  - Shared fictional generators/fixtures stay inside the test files; no test helper module unless two files need the same arbitrary (then `redaction/test-arbitraries.ts`, test-only).
- **Known misses are pinned, not hidden.** A documented limit gets a test asserting the current behaviour, named `known miss: ...` or `accepted false positive: ...`, so a change in either direction is visible.
- **fast-check:** added as a devDependency of `@hush/api` because the issue asks for it. Checked: `fast-check` 4.11.0, last published 2026-11-27, actively maintained, no runtime dependencies to speak of, works with Vitest directly via `fc.assert`. Not `@fast-check/vitest` (a second package for sugar we don't need).
- **Determinism (CLAUDE.md: tests must be deterministic).** Every `fc.assert` gets a fixed `seed` and `numRuns` (default 200 per property; keep the property file under ~2 s). On failure fast-check prints the seed and shrunk counterexample; the counterexample is then added as a fixed table case in `redact.test.ts` (regression test first) before any fix. No `Date.now()` or random seeds.
- **Properties, defined precisely.** Generators produce _fictional_ PII that the detector is documented to catch, embedded in benign filler text drawn from a word list that contains no cue words, digits, `@`, `+` or capitalised words after cues:
  1. **No detected PII survives (per category and mixed).** For generated `pii` values of one category (and a mix of all five), embedded at random positions in benign filler with a separating space or punctuation: `redact(s).text` contains none of the `pii` strings, and `counts[category]` equals the number of distinct normalised values.
  2. **Mapping round-trips.** Replacing each placeholder in `text` by `mapping.get(placeholder)` reproduces the NFC-normalised, zero-width-stripped input exactly. (Test-local reconstruction, not a product `restore()`.)
     Precondition: each value appears in one form only (the mapping keeps the first original string, so `91234567` and `９１２３４５６７` in one message cannot both restore). Companion property 2b: the same value repeated in identical form yields one placeholder (`counts[cat] === 1`) and round-trips exactly. Filler includes decomposed accents and U+200B, so the comparison is against the normalised input.
  3. **Placeholders are well formed and one to one.** Every `[CATEGORY_n]` token in `text` is either a `mapping` key or was literally in the input; every `mapping` key appears in `text` and not in the input; `sum(counts) === mapping.size`.
  4. **Benign text is untouched.** Filler text alone (generated from the safe word list plus numbers in non-PII shapes: doses `\d{1,3}(\.\d)? mg`, percentages, `HH:MM` times, years 2000-2030 without a cue) comes back identical with an empty mapping.
  5. **Idempotence.** `redact(redact(s).text).text === redact(s).text` and the second call's mapping is empty.
  6. **Never throws, bounded time.** `fc.string({ unit: 'binary', maxLength: CHAT_MESSAGE_MAX })` never throws (the ReDoS timing table stays the time bound).
  - Generators: emails from `[a-z0-9._%+-]` locals and `example.com/.org/.sg`-style domains; NRICs built from `[STFGM]` + 7 digits + computed valid letter (loose and strict shapes) and strict shapes with any letter; SG phones from `[3689]\d{7}` in each documented format, international `+CC` forms; DOB as cue + optional filler + each date shape; NAME as cue + 1-4 capitalised words from a fictional name list (+ optional connector / initial). All values fictional (no real NRIC owners: generated numbers are synthetic and never stored).
- **False-positive corpus.** About 60 realistic patient messages and clinic FAQ lines across the three service lines (hair loss, weight, sexual health), with doses (`5 mg`, `0.25 mg weekly`, `2.4 mg`), percentages, BMI/HbA1c, blood pressure `130/85`, clinic hours (`9am-6pm`, `8:30 - 17:30`), treatment dates without a birth cue, prices, weights/heights, durations, version-like numbers, ICD-style codes, and numbers that resemble phones or NRICs but are not PII-shaped (7 or 9 digits, leading 1/2/4/5/7, `1800 123 4567` hotline, NRIC-like without check letter). Each must come back unchanged with an empty mapping.
  - Cases that _are_ currently redacted and that #38 accepted on purpose go in a separate `accepted false positives` table asserting today's output, with the #38 reasoning cited.
- **Bugs found.** A genuine false positive or miss that contradicts #38's documented intent is a bug: write the failing regression test first, then fix in `redact.ts` / `nric.ts`. That makes the PR high-risk (redaction, rule 1): call it out in the PR description. Where intent is unclear, do not decide: list it under Open questions and pin current behaviour meanwhile.

### Real false positives found while writing this spec (probe of ~25 health sentences)

| Input                                                                                       | Output today             | #38 status                                                         |
| ------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------ |
| `Reference 3000 4000 for ...`, `Results 6000 8000 ng`                                       | `[PHONE_1]`              | Accepted (4+4 digit pair fails closed).                            |
| `My order number is 98765432.`                                                              | `... [PHONE_1].`         | Consistent with SG shape. Decided: accept, pin.                    |
| `Lot T2024001A expires 2026-12`                                                             | `Lot [NRIC_1] ...`       | Accepted (strict shape always redacted).                           |
| `I'm Hoping`, `I'm Interested`, `This is Urgent`, `This is Finasteride related`, `Mr Right` | `[NAME_1]`               | Accepted class (`I'm Fine`); denylist stays. Decided: accept, pin. |
| `I was born in 1990s`                                                                       | `I was born in [DOB_1]s` | Not covered by #38. Decided: fix (word boundary).                  |

Left intact already: doses, percentages, BMI, `130/85`, clinic hours, treatment dates, `1800 123 4567`, `Batch S1234567 lot`, `I am Concerned`, `I am On Wegovy`, `Born in Singapore`.

**Out of scope:** wiring into chat or providers (#40); output echo check (#52); evals (#68); new PII categories (addresses, postcodes, cards, passports, MRNs, URLs); changing detection scope (all-dates DOB, name library); coverage thresholds in CI config.

## Risk

Test-only by default, so low runtime risk. It becomes **high-risk (redaction, rule 1)** the moment a bug fix touches `redact.ts` or `nric.ts`: regression test first, PR description calls it out, and every existing test must still pass unchanged. Risks: flaky properties (mitigated by fixed seeds), generators that produce text the module is documented not to catch and so "fail" spuriously (mitigated by generating only documented shapes and pinning limits separately), and the restructure silently dropping a case (mitigated by comparing test counts before/after: the reorganised suite must have at least the 211 baseline tests).

## Design

### Files

| File                                                         | Change                                                                             |
| ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `apps/api/package.json`, `pnpm-lock.yaml`                    | Add `fast-check` (exact version, like other devDependencies) to `devDependencies`. |
| `apps/api/src/redaction/redact.test.ts`                      | Restructure into per-category tables; add the gap cases and known-miss pins.       |
| `apps/api/src/redaction/nric.test.ts`                        | Small additions only if gaps found (e.g. lowercase loose vectors for each prefix). |
| `apps/api/src/redaction/redact.property.test.ts` (new)       | Properties 1-6, fixed seeds.                                                       |
| `apps/api/src/redaction/redact.false-positive.test.ts` (new) | Health-text corpus and accepted false positives table.                             |
| `apps/api/src/redaction/redact.ts`, `nric.ts`                | Two decided fixes: full-width phone digits, DOB year word boundary (test first).   |

No env var, migration, endpoint or shared-schema change.

### Code style

```ts
import fc from 'fast-check';

const RUN = { seed: 0x39, numRuns: 200 } as const; // fixed: CI must be deterministic

it('no generated SG phone survives in benign text', () => {
  fc.assert(
    fc.property(fc.array(sgPhone, { minLength: 1, maxLength: 3 }), filler, (phones, words) => {
      const r = redact(embed(words, phones));
      for (const p of phones) expect(r.text).not.toContain(p);
    }),
    RUN,
  );
});
```

## Commands

```bash
pnpm --filter @hush/api add -D --save-exact fast-check
pnpm --filter @hush/api exec vitest run --project unit src/redaction
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy

Vitest `unit` project, beside the source, fictional data only (`example.com` domains, synthetic NRICs, `9123 4567`-style numbers, invented names). Table-driven (`it.each`) for every category; fast-check for the guarantees; a corpus file for false positives. The reorganised suite must contain every pre-existing case (test count ≥ 211 before additions).

## Boundaries

- Always: fixed seeds; fictional PII; keep every existing case; pin documented limits with a named test; regression test before any product fix.
- Ask first: any change to detection intent (growing the weak-cue denylist, treating 8-digit order numbers differently, catching `65xxxxxxxx`, full-width handling beyond PHONE); any dependency beyond `fast-check`.
- Never: weaken, skip or delete a failing test to go green; real PII in fixtures; touch chat wiring or other modules; log matched values in test output (`expect` messages may show synthetic values only).

## Success criteria

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
- Each category in `redact.test.ts` has positive and negative `it.each` tables covering the gap list above.
- `redact.property.test.ts` implements properties 1-6 with fixed seeds and passes repeatably.
- `redact.false-positive.test.ts` has ≥ 50 health-text cases passing unchanged plus the accepted-false-positive table.
- Full-width PHONE digits redacted and `born in 1990s` left intact, each with a regression test written first.
- Known limits from #38 (bare `65` prefix, case-sensitive honorific/weak cues, no-cue names) are pinned by named tests.
- PR notes: test-only or high-risk (if `redact.ts`/`nric.ts` changed), fast-check added and why, open-question outcomes.

## Decisions on earlier open questions

All four decided by the user before build.

1. **Decided: 8-digit numbers starting 3/6/8/9 that are not phones** (`order number 98765432`) keep being redacted (fail closed, like the 4+4 case). Pinned as `accepted false positive: ...` in the accepted table.
2. **Decided: full-width digits are FIXED; bare `65` prefix is NOT.**
   - `９１２３４５６７` (and full-width `+`, `＋６５ ９１２３ ４５６７`) must be redacted as PHONE. High-risk change in `redact.ts`: failing test first, call out in the PR.
   - Fold set: full-width digits and `＋－．（）`. Two passes: plain ASCII first (so a stray full-width digit beside an ASCII number cannot defeat the `(?<!\d)`/`(?!\d)` guards), then the folded copy with the ASCII matches masked; both share one placeholder table and are replaced in document order.
   - Run-on fix: the international branch no longer accepts a `.` followed by whitespace inside a number, so `+44 20 7946 0958. 9123 4567` is two phones (found by property 1; the SG branch has no dot separator and was unaffected). Known miss, accepted to stop sentence run-on leaks: formats with a dot followed by whitespace inside the number, e.g. `+1. 415 555 0132`.
   - Constraint: matching may run on a folded copy (full-width digits and `＋－．（）` to ASCII), but the fold must be same-length (one code unit in, one out) so offsets stay valid. `mapping` must hold the **original full-width string**, never the folded one; the redacted `text` must keep every non-matched character exactly as input (no NFKC on the whole text, no changes to non-digit text such as full-width letters or punctuation). The same value in full-width and ASCII form reuses one placeholder (key from folded digits). The property 2 round-trip must still hold.
   - `6591234567` stays unredacted: pinned as `known miss: ...` (too ambiguous with other 10-digit numbers).
3. **Decided: `born in 1990s` is FIXED** (implemented as `(?![a-z])` after a bare year, not `\b`, so `born in 1990_` is still redacted; a year glued to a letter, `born 1990in`, is a known miss; `born 1/2/1990s` gives `born [DOB_1]s`, pinned). A decade is left alone (`born in 1990s` unchanged, not `[DOB_1]s`). High-risk change in `redact.ts`: failing test first, call out in the PR. `born 1990`, `born in 1990.` and `born in 1990,` stay redacted.
4. **Decided: weak/honorific name cues** (`I'm Hoping`, `I'm Interested`, `This is Urgent`, `This is Finasteride related`, `Mr Right`) keep redacting. Pinned in the accepted false positives table; `WEAK_NOT_NAME` is not grown.

Both fixes (2, 3) make this PR high-risk (redaction, rule 1). The "Ask first" boundary above is satisfied for exactly these two changes and nothing else.

## Open questions

None.
