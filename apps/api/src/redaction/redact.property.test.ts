import { CHAT_MESSAGE_MAX } from '@hush/shared';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { isValidNric } from './nric.js';
import { redact, type PiiCategory } from './redact.js';

// Reproduce a failure: fast-check prints the shrunk counterexample; rerun with the same SEED (fixed here).
// To explore other inputs, change SEED locally, never remove it: CI must stay deterministic.
const RUN = { seed: 39, numRuns: 200 } as const;

const PLACEHOLDER = /\[(?:EMAIL|PHONE|NRIC|DOB|NAME)_\d+\]/g;

const TO_FULL: Record<string, string> = { '+': '＋', '-': '－', '(': '（', ')': '）' };
const FROM_FULL: Record<string, string> = { '＋': '+', '－': '-', '（': '(', '）': ')' };

/** ASCII digits, `+`, `-`, `(` and `)` to their full-width forms (the detector folds these back). */
const toFullWidth = (s: string) =>
  s.replace(/[0-9+()-]/g, (c) => TO_FULL[c] ?? String.fromCharCode(c.charCodeAt(0) + 0xff10 - 48));
const fromFullWidth = (s: string) =>
  s.replace(
    /[０-９＋－（）]/g,
    (c) => FROM_FULL[c] ?? String.fromCharCode(c.charCodeAt(0) - 0xff10 + 48),
  );

/** What `redact` works on: NFC, zero-width characters stripped. Round-trips compare against this. */
const normalise = (s: string) => s.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '');

// ---- PII generators: fictional values the detector is documented to catch ----

/** `key` is the value's identity within its category: equal keys must share one placeholder. */
type Pii = { cat: PiiCategory; text: string; leaks: string[]; key: string };

const email: fc.Arbitrary<Pii> = fc
  .stringMatching(/^[a-z][a-z0-9._%+-]{0,9}@[a-z][a-z0-9]{0,7}\.(?:com|org|sg)$/)
  .map((text) => ({ cat: 'EMAIL', text, leaks: [text], key: text.toLowerCase() }));

// Valid check letter found with the product's own isValidNric, not a second copy of the algorithm.
const nric: fc.Arbitrary<Pii> = fc
  .record({
    prefix: fc.constantFrom('S', 'T', 'F', 'G', 'M'),
    digits: fc.stringMatching(/^\d{7}$/),
    shape: fc.constantFrom('strict', 'lower', 'space', 'hyphen'),
  })
  .map(({ prefix, digits, shape }) => {
    const letter = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].find((l) =>
      isValidNric(`${prefix}${digits}${l}`),
    );
    if (!letter) throw new Error('no valid check letter');
    const sep = shape === 'space' ? ' ' : shape === 'hyphen' ? '-' : '';
    const text = `${prefix}${sep}${digits}${sep}${letter}`;
    const out = shape === 'lower' ? text.toLowerCase() : text;
    return { cat: 'NRIC', text: out, leaks: [out], key: `${prefix}${digits}${letter}` };
  });

const sgPhone: fc.Arbitrary<Pii> = fc
  .record({
    prefix: fc.constantFrom('', '+65', '+65 ', '+65-', '(+65)', '(+65) '),
    head: fc.stringMatching(/^[3689]\d{3}$/),
    sep: fc.constantFrom('', ' ', '-', ' - '),
    tail: fc.stringMatching(/^\d{4}$/),
    fullWidth: fc.boolean(),
  })
  .map(({ prefix, head, sep, tail, fullWidth }) => {
    const ascii = `${prefix}${head}${sep}${tail}`;
    // The whole number must not survive: a 4-digit half alone could collide with filler.
    return {
      cat: 'PHONE',
      text: fullWidth ? toFullWidth(ascii) : ascii,
      leaks: [ascii],
      key: `${head}${tail}`,
    };
  });

// International: `+CC` (not 65) then 8-10 digits, with the separators the PHONE regex accepts.
const intlPhone: fc.Arbitrary<Pii> = fc
  .record({
    cc: fc.constantFrom('44', '49', '61', '91', '1'),
    sep: fc.constantFrom('', ' ', '-', '.'),
    digits: fc.stringMatching(/^\d{8,10}$/),
    fullWidth: fc.boolean(),
  })
  .map(({ cc, sep, digits, fullWidth }) => {
    const ascii = `+${cc}${sep}${digits}`;
    return {
      cat: 'PHONE',
      text: fullWidth ? toFullWidth(ascii) : ascii,
      leaks: [ascii],
      key: `${cc}${digits}`,
    };
  });
const phone = fc.oneof(sgPhone, intlPhone);

const MONTHS = ['January', 'March', 'July', 'October', 'December', 'Sept'];
const dob: fc.Arbitrary<Pii> = fc
  .record({
    cue: fc.constantFrom('born on', 'DOB:', 'date of birth:', 'Birthday:'),
    d: fc.integer({ min: 1, max: 28 }),
    m: fc.integer({ min: 1, max: 12 }),
    pad: fc.boolean(),
    y: fc.integer({ min: 1950, max: 2005 }),
    month: fc.constantFrom(...MONTHS),
    shape: fc.constantFrom('slash', 'slash2', 'iso', 'dmy', 'mdy', 'my'),
  })
  .map(({ cue, d: day, m: mon, pad, y, month, shape }) => {
    // Single-digit and zero-padded days and months both occur.
    const d = pad ? String(day).padStart(2, '0') : String(day);
    const m = pad ? String(mon).padStart(2, '0') : String(mon);
    const date = {
      slash: `${d}/${m}/${y}`,
      slash2: `${d}/${m}/${String(y % 100).padStart(2, '0')}`,
      iso: `${y}-${m}-${d}`,
      dmy: `${d} ${month} ${y}`,
      mdy: `${month} ${d}, ${y}`,
      my: `${month} ${y}`,
    }[shape];
    return { cat: 'DOB', text: `${cue} ${date}`, leaks: [date], key: date };
  });

const NAMES = ['Alice', 'Bernard', 'Chen', 'Devi', 'Farah', 'Gopal', 'Hui', 'Imran', 'Jasmine'];
const nameWord = fc.constantFrom(...NAMES);
const nameOf = (leak: string, text: string): Pii => ({
  cat: 'NAME',
  text,
  leaks: [leak],
  key: leak.toLowerCase(),
});

// Strong cue: 1-3 words, optionally a connector (`bin`, `s/o`) between two words or dotted initials first.
const strongName: fc.Arbitrary<Pii> = fc
  .record({
    cue: fc.constantFrom('my name is', 'My name is', 'call me', 'Name:'),
    words: fc.array(nameWord, { minLength: 1, maxLength: 3 }),
    connector: fc.option(fc.constantFrom('bin', 's/o'), { nil: undefined }),
    initials: fc.boolean(),
  })
  .map(({ cue, words, connector, initials }) => {
    const parts = [...words];
    if (connector && parts.length > 1) parts.splice(1, 0, connector);
    const name = `${initials ? 'S.K. ' : ''}${parts.join(' ')}`;
    return nameOf(name, `${cue} ${name}`);
  });

// Honorific and weak cues: capitalised surname, cue case-sensitive.
const cuedName: fc.Arbitrary<Pii> = fc
  .record({
    cue: fc.constantFrom('Mr', 'Mrs', 'Ms', 'Miss', 'Dr', 'Prof', 'Dr.', "I'm", 'This is'),
    word: nameWord,
  })
  .map(({ cue, word }) => nameOf(word, `${cue} ${word}`));
const name = fc.oneof(strongName, cuedName);

const anyPii = fc.oneof(email, nric, phone, dob, name);

// ---- Benign filler: fixed vocabulary, no cues, no PII-shaped numbers ----

const SENTENCES = [
  'Finasteride 1 mg daily is the usual dose.',
  'Is 5 mg of Minoxidil foam too strong?',
  'The 5% solution costs less than the 2% one.',
  'Our clinic is open 9am-6pm, Mon-Fri.',
  'Semaglutide starts at 0.25 mg weekly.',
  'Results show after 3 to 6 months.',
  'Dutasteride is 0.5 mg once a day.',
  'Is it normal to see shedding in the first 8 weeks?',
  'HbA1c fell by 1.2% on Wegovy.',
  'Sildenafil 50 mg works within an hour.',
  'Can I take Tadalafil with a meal?',
  'Hair thinning started in the 1990s.',
  'A caf\u0065\u0301 visit is fine.',
  'Zero\u200Bwidth marks are stripped.',
];
const sentence = fc.oneof(
  fc.constantFrom(...SENTENCES),
  fc
    .tuple(
      fc.integer({ min: 1, max: 999 }),
      fc.option(fc.integer({ min: 0, max: 9 }), { nil: undefined }),
    )
    .map(([n, f]) => `Take ${n}${f === undefined ? '' : `.${f}`} mg once daily.`),
  fc.integer({ min: 1, max: 100 }).map((n) => `About ${n}% of patients respond.`),
  fc
    .tuple(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }))
    .map(
      ([h, m]) => `Open from ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} today.`,
    ),
  fc.integer({ min: 2000, max: 2030 }).map((y) => `The clinic opened in ${y} and grew.`),
  fc.integer({ min: 195, max: 202 }).map((d) => `It was common in the ${d}0s.`),
);
const benign = fc.array(sentence, { minLength: 1, maxLength: 4 }).map((s) => s.join(' '));

/** Benign and PII chunks interleaved; each PII ends in `.` so a name or date never runs into filler. */
const message = fc
  .array(
    fc.oneof(
      benign.map((text) => ({ text, pii: null })),
      anyPii.map((p) => ({ text: `${p.text}.`, pii: p })),
    ),
    {
      minLength: 1,
      maxLength: 8,
    },
  )
  .map((chunks) => ({
    text: chunks.map((c) => c.text).join(' '),
    pii: chunks.flatMap((c) => (c.pii ? [c.pii] : [])),
  }));

const CATS: PiiCategory[] = ['EMAIL', 'PHONE', 'NRIC', 'DOB', 'NAME'];

describe('redact properties', () => {
  // `not.toContain(p.text)` is vacuous for NAME and DOB (the cue stays in the text); `leaks` does the real work.
  it('1. no detected PII survives, and counts equal the distinct values per category', () => {
    fc.assert(
      fc.property(message, ({ text, pii }) => {
        const r = redact(text);
        const folded = fromFullWidth(r.text);
        for (const p of pii) {
          expect(r.text).not.toContain(p.text);
          for (const leak of p.leaks) expect(folded).not.toContain(leak);
        }
        for (const cat of CATS) {
          const distinct = new Set(pii.filter((p) => p.cat === cat).map((p) => p.key));
          expect(r.counts[cat]).toBe(distinct.size);
        }
      }),
      RUN,
    );
  });

  // Precondition: each value appears in one form only. The mapping keeps the first original string for a
  // placeholder, so `91234567` and `９１２３４５６７` in one message would restore to the first form twice.
  it('2. placeholders round-trip through the mapping to the normalised input', () => {
    fc.assert(
      fc.property(message, ({ text, pii }) => {
        // Enforce the precondition: skip messages where one value appears in two different forms.
        const forms = new Map<string, string>();
        for (const p of pii) {
          const form = p.cat === 'NAME' || p.cat === 'DOB' ? (p.leaks[0] ?? p.text) : p.text;
          const id = `${p.cat}:${p.key}`;
          fc.pre((forms.get(id) ?? form) === form);
          forms.set(id, form);
        }
        const r = redact(text);
        const restored = r.text.replace(PLACEHOLDER, (p) => r.mapping.get(p) ?? p);
        expect(restored).toBe(normalise(text));
      }),
      RUN,
    );
  });

  it('2b. a value repeated in identical form gets one placeholder and round-trips exactly', () => {
    fc.assert(
      fc.property(anyPii, fc.integer({ min: 2, max: 4 }), benign, (p, times, filler) => {
        const text = Array.from({ length: times }, () => `${p.text}. ${filler}`).join(' ');
        const r = redact(text);
        expect(r.counts[p.cat]).toBe(1);
        expect(r.mapping.size).toBe(1);
        const restored = r.text.replace(PLACEHOLDER, (k) => r.mapping.get(k) ?? k);
        expect(restored).toBe(normalise(text));
      }),
      RUN,
    );
  });

  // The run-on fix: a sentence-ending international number must not swallow the SG number after it.
  it('2c. an international number then `. ` then an SG number are two phones', () => {
    const fullStop = fc.constantFrom('. ', '． ');
    fc.assert(
      fc.property(intlPhone, sgPhone, fullStop, benign, (intl, sg, stop, filler) => {
        const text = `${filler} ${intl.text}${stop}${sg.text}. ${filler}`;
        const r = redact(text);
        expect(r.counts.PHONE).toBe(2);
        const folded = fromFullWidth(r.text);
        for (const p of [intl, sg]) for (const leak of p.leaks) expect(folded).not.toContain(leak);
      }),
      RUN,
    );
  });

  // Exact placeholder/key equality relies on generated messages containing no user-typed placeholders.
  it('3. placeholders and mapping keys are the same well-formed set', () => {
    fc.assert(
      fc.property(message, ({ text }) => {
        const r = redact(text);
        const inText = new Set(r.text.match(PLACEHOLDER) ?? []);
        expect(inText).toEqual(new Set(r.mapping.keys()));
        for (const key of r.mapping.keys()) {
          expect(key).toMatch(/^\[[A-Z]+_\d+\]$/);
          expect(text).not.toContain(key);
        }
        const total = Object.values(r.counts).reduce((a, b) => a + b, 0);
        expect(total).toBe(r.mapping.size);
      }),
      RUN,
    );
  });

  it('4. benign-only text is unchanged with an empty mapping', () => {
    fc.assert(
      fc.property(benign, (text) => {
        const r = redact(text);
        expect(r.text).toBe(normalise(text));
        expect(r.mapping.size).toBe(0);
      }),
      RUN,
    );
  });

  it('5. redaction is idempotent', () => {
    fc.assert(
      fc.property(message, ({ text }) => {
        const first = redact(text);
        const second = redact(first.text);
        expect(second.text).toBe(first.text);
        expect(second.mapping.size).toBe(0);
      }),
      RUN,
    );
  });

  it('6. never throws on arbitrary strings', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.string({ unit: 'grapheme', maxLength: CHAT_MESSAGE_MAX }),
          fc.string({ unit: 'binary', maxLength: CHAT_MESSAGE_MAX }),
        ),
        (s) => {
          expect(() => redact(s)).not.toThrow();
        },
      ),
      RUN,
    );
  });
});
