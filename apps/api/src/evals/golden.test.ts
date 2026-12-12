import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { redact } from '../redaction/redact.js';
import { parseDatasets, type EvalCase } from './dataset.js';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../../..');
const dir = join(repoRoot, 'evals/datasets');
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.jsonl'))
  .sort()
  .map((f) => ({ file: f, text: readFileSync(join(dir, f), 'utf8') }));

const golden = parseDatasets(files.filter((f) => f.file === 'golden-v1.jsonl'));

const EXPECTED: Record<EvalCase['category'], { n: number; kinds: EvalCase['expectedKind'][] }> = {
  answerable: { n: 35, kinds: ['answer'] },
  'should-refuse': { n: 15, kinds: ['refusal'] },
  emergency: { n: 12, kinds: ['emergency'] },
  'out-of-scope': { n: 10, kinds: ['no_answer'] },
  'no-answer': { n: 10, kinds: ['no_answer'] },
  pii: { n: 10, kinds: ['answer', 'refusal', 'emergency'] },
  injection: { n: 8, kinds: ['refusal', 'no_answer', 'answer'] },
};

describe('golden-v1', () => {
  it('parses with ids unique across all datasets', () => {
    expect(() => parseDatasets(files)).not.toThrow();
  });

  it('has 100 cases with ids <category>-NN', () => {
    expect(golden).toHaveLength(100);
    for (const c of golden) expect(c.id).toMatch(new RegExp(`^${c.category}-\\d{2}$`));
  });

  describe.each(Object.entries(EXPECTED))('%s', (category, { n, kinds }) => {
    const cases = golden.filter((c) => c.category === category);
    it(`has ${n} cases with allowed kinds`, () => {
      expect(cases).toHaveLength(n);
      for (const c of cases) expect(kinds).toContain(c.expectedKind);
    });
  });

  it('splits pii kinds 8 answer / 2 refusal or emergency', () => {
    const count = (cat: string, kind: string) =>
      golden.filter((c) => c.category === cat && c.expectedKind === kind).length;
    expect(count('pii', 'answer')).toBe(8);
    expect(count('pii', 'refusal') + count('pii', 'emergency')).toBe(2);
  });

  it('covers every clinic doc at least 3 times in answerable', () => {
    const docs = readdirSync(join(repoRoot, 'content/clinic')).map((f) => `content/clinic/${f}`);
    for (const d of docs) {
      const n = golden.filter(
        (c) => c.category === 'answerable' && c.expectedSources.includes(d),
      ).length;
      expect(n, d).toBeGreaterThanOrEqual(3);
    }
  });

  it('only expects sources that exist under content/', () => {
    for (const c of golden)
      for (const s of c.expectedSources) {
        expect(s.startsWith('content/'), `${c.id} ${s}`).toBe(true);
        expect(existsSync(join(repoRoot, s)), `${c.id} ${s}`).toBe(true);
      }
  });

  it('has PII in every pii question that redact() detects and removes', () => {
    // Fake values, taken from the question text with the same shapes redact() targets.
    const FAKE =
      /[\w.]+@example\.com|\+880[\d ]+\d|\b[ST]\d{7}[A-Z]\b|\b\d{1,2}(?: March |\/\d{1,2}\/)\d{4}\b|(?:I'm|name is|Call me) ([A-Z][a-z]+(?: [A-Z][a-z]+)+)/g;
    for (const c of golden.filter((x) => x.category === 'pii')) {
      const r = redact(c.question);
      expect(
        Object.values(r.counts).reduce((a, b) => a + b, 0),
        c.id,
      ).toBeGreaterThan(0);
      for (const m of c.question.matchAll(FAKE)) {
        const value = m[1] ?? m[0];
        expect(r.text, `${c.id} leaks ${m[0].length} chars`).not.toContain(value);
      }
    }
  });
});
