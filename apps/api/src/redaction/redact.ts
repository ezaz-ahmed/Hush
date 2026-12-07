import { inspect } from 'node:util';
import { replaceNric } from './nric.js';

export type PiiCategory = 'EMAIL' | 'PHONE' | 'NRIC' | 'DOB' | 'NAME';

export interface Redaction {
  /** Input with every detected value replaced by `[CATEGORY_n]`. */
  text: string;
  /** Placeholder -> first-seen original. Server-side only: never log, trace, persist in clear or send out. */
  mapping: ReadonlyMap<string, string>;
  /** Distinct values per category. Safe to log (categories and counts, no content). */
  counts: Readonly<Record<PiiCategory, number>>;
}

/** Map that refuses to print its entries: `util.inspect` (console.log, Nest logger, test diffs), JSON and `String` all hide the originals. */
class PiiMapping extends Map<string, string> {
  toJSON(): Record<string, never> {
    return {};
  }
  [inspect.custom](): string {
    return `PiiMapping(${this.size} entries, redacted)`;
  }
}

interface State {
  mapping: PiiMapping;
  counts: Record<PiiCategory, number>;
  /** `CATEGORY:normalisedKey` -> placeholder, so the same value reuses its placeholder. */
  seen: Map<string, string>;
  /** Raw input: placeholder-looking text the user typed must not be reused as a placeholder. */
  input: string;
  /** Last number tried per category (can run ahead of `counts` when typed placeholders are skipped). */
  next: Record<PiiCategory, number>;
}

type Detector = (text: string, state: State) => string;

/** Placeholder for `original`; `key` is its normalised identity within the category. */
function placeholderFor(
  state: State,
  category: PiiCategory,
  key: string,
  original: string,
): string {
  const id = `${category}:${key}`;
  const existing = state.seen.get(id);
  if (existing) return existing;
  state.counts[category] += 1;
  let placeholder: string;
  do {
    state.next[category] += 1;
    placeholder = `[${category}_${state.next[category]}]`;
  } while (state.input.includes(placeholder));
  state.seen.set(id, placeholder);
  state.mapping.set(placeholder, original);
  return placeholder;
}

// Practical local@domain.tld, not RFC 5322. Bounded quantifiers keep matching linear.
const EMAIL = /[A-Za-z0-9._%+-]{1,64}@(?:[A-Za-z0-9-]{1,63}\.){1,8}[A-Za-z]{2,24}/g;

const detectEmail: Detector = (text, state) =>
  text.replace(EMAIL, (m) => placeholderFor(state, 'EMAIL', m.toLowerCase(), m));

const detectNric: Detector = (text, state) =>
  replaceNric(text, (key, original) => placeholderFor(state, 'NRIC', key, original));

// SG: optional +65 / (+65), 8 digits from 3/6/8/9, optional 4+4 split. International: `+` then 8-17 digits
// with single space (incl. non-breaking), dot, hyphen, en dash or bracket separators (SG split also allows
// ` - `). A dot followed by whitespace ends the number (`+44 20 7946 0958. 9123 4567` is two). Digit
// lookarounds stop it eating into longer runs.
const PHONE =
  /(?<!\d)(?:(?:\(?\+65\)?[\p{Zs}\u2013-]?)?[3689]\d{3}(?:\p{Zs}[\u2013-]\p{Zs}|[\p{Zs}\u2013-]?)\d{4}|\+(?:\d(?:\.(?!\p{Zs})|[\p{Zs}()\u2013-]){0,2}){7,16}\d)(?!\d)/gu;

// Full-width digits, `+`, `-`, `.`, `(` and `)` to ASCII, one UTF-16 unit each, so indices in the folded copy match the original.
const FULL_WIDTH_PUNCT: Record<string, string> = {
  '\uFF0B': '+',
  '\uFF0D': '-',
  '\uFF0E': '.',
  '\uFF08': '(',
  '\uFF09': ')',
};
const foldWidth = (s: string) =>
  s.replace(
    /[\uFF10-\uFF19\uFF0B\uFF0D\uFF0E\uFF08\uFF09]/g,
    (c) => FULL_WIDTH_PUNCT[c] ?? String.fromCharCode(c.charCodeAt(0) - 0xff10 + 48),
  );

const phoneKey = (m: string) => {
  const digits = m.replace(/\D/g, '');
  return /^\(?\+65/.test(m) ? digits.slice(2) : digits;
};

// Two passes: plain ASCII first (so a stray full-width digit beside an ASCII number cannot defeat the digit
// guards), then the folded copy with the ASCII matches masked. Matches are replaced in document order, sharing
// `state`, and slice the original so non-digit text and `mapping` stay byte-identical.
const detectPhone: Detector = (text, state) => {
  const found = [...text.matchAll(PHONE)].map((m) => ({ at: m.index, m: m[0] }));
  let masked = '';
  let last = 0;
  for (const { at, m } of found) {
    masked += text.slice(last, at) + '#'.repeat(m.length);
    last = at + m.length;
  }
  masked += text.slice(last);
  for (const f of foldWidth(masked).matchAll(PHONE)) found.push({ at: f.index, m: f[0] });
  found.sort((x, y) => x.at - y.at);
  let out = '';
  let pos = 0;
  for (const { at, m } of found) {
    const original = text.slice(at, at + m.length);
    out += text.slice(pos, at) + placeholderFor(state, 'PHONE', phoneKey(m), original);
    pos = at + m.length;
  }
  return out + text.slice(pos);
};

// DOB only counts after a birth cue: ordinary medical dates and ages stay. Known miss: date before the cue.
// Up to 3 letter-only filler words (`born on`, `birthday is on`) sit between cue and date, matched lazily so
// `born March 1990` takes the whole date. Fillers and separators use disjoint classes, so matching stays linear.
const MONTH = '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]{0,6}';
const DOB_DATE = [
  '\\d{4}[/.-]\\d{1,2}[/.-]\\d{1,2}',
  '\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}',
  `\\d{1,2}(?:st|nd|rd|th)?[ -](?:of )?${MONTH}\\.?,?[ -]\\d{2,4}`,
  `${MONTH}\\.? \\d{1,2}(?:st|nd|rd|th)?,? \\d{4}`,
  `${MONTH}\\.?,? \\d{4}`,
  '(?:19|20)\\d{2}(?![a-z])',
].join('|');
const DOB = new RegExp(
  `(\\b(?:born|d\\.?o\\.?b\\b\\.?|date of birth|birthday|birth date)[ \\t:,=-]{0,3}(?:\\r?\\n[ \\t]{0,3})?(?:[a-z]{1,10}[ \\t:,=-]{1,3}){0,3}?)(?<!\\d)(${DOB_DATE})(?!\\d)`,
  'gi',
);

const detectDob: Detector = (text, state) =>
  text.replace(
    DOB,
    (_m, cue: string, date: string) => cue + placeholderFor(state, 'DOB', date.trim(), date),
  );

// NAME: cue-based heuristics, no library. Three tiers; only the name is replaced, the cue stays.
//   strong    `my name is`, `my name's`, `call me`, `name:`: next up to 4 words in any case.
//   honorific `Dr`, `Mr`, `Mrs`, `Ms`, `Mdm`, `Miss`, `Prof`: next up to 4 capitalised words.
//   weak      `I'm`, `I am`, `this is`: as honorific, but the first word must not be in WEAK_NOT_NAME.
// A word is letters and marks (any script with case) plus internal `'` or `-`. A single capital letter with
// an optional `.`, or up to 4 dotted initials (`S.K.`), is an initial and stays in the run. One connector (CONNECTORS) may sit between name words;
// connectors do not count toward the cap, so up to 4 name words fit on each side of it. Words are joined by
// 1-3 spaces, tabs or non-breaking spaces, so every repetition is bounded and the patterns stay linear.
// The regex finds a generous run (at most 10 items); `nameSpan` applies the stop words and the cap.
// Placeholders start with `[`, never a letter.
const L = '[\\p{L}\\p{M}]';
const WORD = `${L}{1,30}(?:['’-]${L}{1,30}){0,3}`;
const CAP_WORD = `\\p{Lu}${L}{0,29}(?:['’-]${L}{1,30}){0,3}`;
const HSPACE = '[\\p{Zs}\\t]'; // horizontal whitespace incl. non-breaking space, never newlines
const SEP = `${HSPACE}{1,3}`;
const CONNECTORS = ['bin', 'binti', 'binte', 'bte', 's/o', 'd/o'];
const CONNECTOR_SET = new Set(CONNECTORS);
const CONNECTOR_ALT = CONNECTORS.join('|');
// Connector as a whole word, so `S/O` is never split. The strong regex already has the `i` flag.
const CONN = `(?:${CONNECTOR_ALT})(?!${L})`;
const CONN_ANY_CASE = `(?i:${CONNECTOR_ALT})(?!${L})`;
const run = (item: string) => `${item}(?:${SEP}${item}){0,9}`;
const STRONG_RUN = run(`(?:${CONN}|(?:\\p{L}\\.){1,4}|${WORD})`);
const CAP_RUN = run(`(?:${CONN_ANY_CASE}|(?:\\p{Lu}\\.){1,4}|${CAP_WORD})`);
// Finishes a word the run stopped inside (over-long or over-hyphenated), so it is never half redacted.
const TAIL = `(?:[\\p{L}\\p{M}'’-]{1,100}(?<=${L}))?`;
// Strong cue: `my name is`, `my name's`, `call me` (optional colon), `name:` (one newline allowed after it).
const STRONG_CUE = `(?:my name(?: is|['’]s)|call me)${HSPACE}{0,3}:?${HSPACE}{1,3}|name${HSPACE}{0,3}:${HSPACE}{0,3}(?:\\r?\\n${HSPACE}{0,3})?`;
// The run is a zero-width lookahead, so a rejected run never swallows a cue inside it.
const NAME_STRONG = new RegExp(`(\\b(?:${STRONG_CUE}))(?=(${STRONG_RUN}${TAIL}))`, 'giu');
const NAME_HONORIFIC = new RegExp(
  `(\\b(?:Dr|Mr|Mrs|Ms|Mdm|Miss|Prof)\\.?${SEP})(?=(${CAP_RUN}${TAIL}))`,
  'gu',
);
const NAME_WEAK = new RegExp(
  `(\\b(?:[Ii]['’]m|[Ii] am|[Tt]his is)${SEP})(?=(${CAP_RUN}${TAIL}))`,
  'gu',
);
const MAX_NAME_WORDS = 4;

/** Words that end a name run. */
const NAME_STOP = new Set([
  'and',
  'i',
  'im',
  'but',
  'from',
  'here',
  'with',
  'or',
  'so',
  'the',
  'a',
  'is',
  'am',
  'my',
  'back',
  'if',
  'later',
  'when',
  "i'm",
  'i’m',
  'at',
  'on',
  'now',
  'tomorrow',
  'tonight',
]);
/** Common capitalised words after a weak cue that are not names. */
const WEAK_NOT_NAME = new Set([
  'not',
  'worried',
  'sorry',
  'taking',
  'allergic',
  'pregnant',
  'diabetic',
  'male',
  'female',
  'singaporean',
  'a',
  'an',
  'the',
  'on',
  'in',
  'at',
  'so',
  'just',
  'very',
  'also',
  'still',
  'currently',
  'concerned',
  'looking',
  'wondering',
  'asking',
  'using',
  'having',
  'here',
  'chinese',
  'malay',
  'indian',
  'eurasian',
  'muslim',
]);

/** A single capital letter (not `I`) with an optional dot: an initial, never a stop word. */
const isInitial = (w: string) => /^\p{Lu}\.?$/u.test(w) && w !== 'I';

/** Name part of one tier match as `[start, end]` (absolute offsets), or null if it is not a name. */
function nameSpan(m: RegExpExecArray, tier: 0 | 1 | 2): [number, number] | null {
  const [, cue = '', run = ''] = m;
  const words = run.split(/[\p{Zs}\t]+/u);
  let kept = 0; // words up to the last name word: a trailing connector is dropped
  let count = 0; // name words since the start or the connector
  let usedConnector = false;
  for (const [i, w] of words.entries()) {
    const lw = w.toLowerCase();
    // `So` (a Korean surname) right after a strong cue is a name, not a stop word.
    const firstWordSo = tier === 0 && i === 0 && lw === 'so' && /^\p{Lu}/u.test(w);
    if (NAME_STOP.has(lw) && !isInitial(w) && !firstWordSo) break;
    if (CONNECTOR_SET.has(lw)) {
      if (usedConnector) break;
      usedConnector = true;
      count = 0;
      continue;
    }
    count += 1;
    if (count > MAX_NAME_WORDS) break;
    kept = i + 1;
  }
  if (kept === 0 || (tier === 2 && WEAK_NOT_NAME.has((words[0] ?? '').toLowerCase()))) return null;
  // Cut `run` at the end of the last kept word so the original inter-word whitespace is kept.
  const wordEnds = [...run.matchAll(/[^\p{Zs}\t]+/gu)].map((w) => w.index + w[0].length);
  const start = m.index + cue.length;
  return [start, start + (wordEnds[kept - 1] ?? 0)];
}

// All tiers run in one pass so NAME numbers follow order of first appearance, not tier order.
// Overlapping spans (a later cue inside or past an earlier name) are merged, so no tail is left behind.
const detectName: Detector = (text, state) => {
  const merged: [number, number][] = [];
  [NAME_STRONG, NAME_HONORIFIC, NAME_WEAK]
    .flatMap((re, tier) => [...text.matchAll(re)].map((m) => nameSpan(m, tier as 0 | 1 | 2)))
    .filter((s): s is [number, number] => s !== null)
    .sort((x, y) => x[0] - y[0])
    .forEach(([start, end]) => {
      const last = merged.at(-1);
      if (last && start <= last[1]) last[1] = Math.max(last[1], end);
      else merged.push([start, end]);
    });
  let out = '';
  let pos = 0;
  for (const [start, end] of merged) {
    const name = text.slice(start, end);
    out +=
      text.slice(pos, start) +
      placeholderFor(state, 'NAME', name.toLowerCase().replace(/[\p{Zs}\t]+/gu, ' '), name);
    pos = end;
  }
  return out + text.slice(pos);
};

/**
 * Fixed order; each detector runs on the previous one's output, so later patterns never see
 * already-redacted values. NAME runs last.
 *
 * Accepted PHONE false positives (fail closed, tracked in the #39 false-positive suite): any 4+4 digit pair
 * starting 3/6/8/9 reads as an SG number (`Vitamin D 3000-4000 IU`, `walk 8000 9000 steps`).
 *
 * PHONE runs an ASCII pass first, then a pass on a same-length copy folded from full-width digits and
 * `＋－．（）`, so both forms redact and share one placeholder. Known misses: a bare `65` prefix with no
 * separator (`6591234567`), full-width NRIC and DOB, and Arabic-Indic or mathematical digits. A dot followed
 * by whitespace ends an international number, so `+1. 415 555 0132` is a known miss (accepted: it stops
 * sentence run-on leaks). Mixed-width numbers leave the full-width part behind (`+６５ 9123 4567`,
 * `+1 415 555 01３２`).
 *
 * Known limits of NAME (heuristic, accepted): honorific and weak cues are case-sensitive (`DR Tan`,
 * `I AM Tan` are missed; strong cues ignore case), names with no cue (`Tell Sarah I'm unwell`, a name
 * signed at the end), lowercase names after weak cues or honorifics, and names in non-Latin scripts
 * are not caught. Weak cues redact some capitalised non-names (`I'm Fine` gives `I'm [NAME_1]`):
 * that costs a little answer quality and leaks nothing. Words over 30 letters, or with more than 3
 * hyphen or apostrophe parts, end the name run (the rest of the word is still redacted). Up to 4 name words
 * are taken on each side of one connector (`s/o`, `bin`, ...); a fifth word is left. 4+ spaces between name words, or more initials than the
 * word cap, end the run. One newline is
 * allowed after `name:`, so an empty `Name:` field followed by a label line redacts the label.
 *
 * Placeholder-looking text typed by the user is plain text, not PII: #40 must not treat it as a mapping key.
 */
const DETECTORS: readonly Detector[] = [
  detectEmail,
  detectNric,
  detectPhone,
  detectDob,
  detectName,
];

/**
 * Replaces PII in `input` with numbered placeholders. Pure, never throws, never logs.
 * The returned `mapping` holds the originals and must stay server-side.
 */
export function redact(input: string): Redaction {
  // NFC so decomposed accents match letter classes; zero-width characters would split words and digits.
  const clean = input.normalize('NFC').replace(/[\u200B-\u200D\uFEFF]/g, '');
  const state: State = {
    mapping: new PiiMapping(),
    counts: { EMAIL: 0, PHONE: 0, NRIC: 0, DOB: 0, NAME: 0 },
    seen: new Map(),
    input: clean,
    next: { EMAIL: 0, PHONE: 0, NRIC: 0, DOB: 0, NAME: 0 },
  };
  let text = clean;
  for (const detector of DETECTORS) text = detector(text, state);
  return { text, mapping: state.mapping, counts: state.counts };
}
