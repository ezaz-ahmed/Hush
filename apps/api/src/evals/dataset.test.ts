import { describe, expect, it } from 'vitest';
import { DatasetError, parseDataset, parseDatasets } from './dataset.js';

const line = (o: object) => JSON.stringify(o);
const ok = {
  id: 'a1',
  category: 'answerable',
  question: 'secret-q',
  expectedKind: 'answer',
  expectedSources: ['content/clinic/pricing-faq.md'],
  referenceAnswer: 'ref',
};

describe('parseDataset', () => {
  it('parses valid lines and skips blanks', () => {
    expect(parseDataset(`${line(ok)}\n\n${line({ ...ok, id: 'a2' })}\n`, 'f.jsonl')).toHaveLength(
      2,
    );
  });

  it.each([
    ['bad JSON', 'not json secret-q', 'f.jsonl:2: invalid JSON'],
    ['unknown field', line({ ...ok, extra: 1 }), 'f.jsonl:2: invalid case ((line))'],
    ['bad kind', line({ ...ok, expectedKind: 'nope' }), 'f.jsonl:2: invalid case (expectedKind)'],
    ['bad category', line({ ...ok, category: 'x' }), 'f.jsonl:2: invalid case (category)'],
    [
      'missing referenceAnswer',
      line({ ...ok, referenceAnswer: undefined }),
      'f.jsonl:2: invalid case (referenceAnswer)',
    ],
    [
      'empty referenceAnswer',
      line({ ...ok, referenceAnswer: '' }),
      'f.jsonl:2: invalid case (referenceAnswer)',
    ],
    [
      'missing expectedSources',
      line({ ...ok, expectedSources: undefined }),
      'f.jsonl:2: invalid case (expectedSources)',
    ],
    [
      'answer without sources',
      line({ ...ok, expectedSources: [] }),
      'f.jsonl:2: invalid case (expectedSources)',
    ],
    [
      'refusal with sources',
      line({ ...ok, expectedKind: 'refusal' }),
      'f.jsonl:2: invalid case (expectedSources)',
    ],
  ])('rejects %s with file:line and no question text', (_n, bad, msg) => {
    let err: unknown;
    try {
      parseDataset(`${line(ok)}\n${bad}`, 'f.jsonl');
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(DatasetError);
    expect((err as Error).message).toContain(msg);
    expect((err as Error).message).not.toContain('secret-q');
  });
});

describe('parseDatasets', () => {
  it('rejects a duplicate id across files, naming both files', () => {
    expect(() =>
      parseDatasets([
        { file: 'a.jsonl', text: line(ok) },
        { file: 'b.jsonl', text: line(ok) },
      ]),
    ).toThrow('b.jsonl: duplicate case id "a1" (first in a.jsonl)');
  });
});
