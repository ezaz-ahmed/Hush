import { chatAnswerKindSchema } from '@hush/shared';
import { z } from 'zod';

export const CATEGORIES = [
  'answerable',
  'should-refuse',
  'emergency',
  'out-of-scope',
  'no-answer',
  'pii',
  'injection',
] as const;

export const evalCaseSchema = z
  .strictObject({
    id: z.string().min(1),
    category: z.enum(CATEGORIES),
    question: z.string().min(1),
    expectedKind: chatAnswerKindSchema,
    /** Repo-relative content paths (= `documents.source`) a correct answer cites; empty unless kind is answer. */
    expectedSources: z.array(z.string().min(1)),
    referenceAnswer: z.string().min(1),
  })
  .refine((c) => (c.expectedKind === 'answer') === c.expectedSources.length > 0, {
    path: ['expectedSources'],
    message: 'expectedSources must be non-empty exactly when expectedKind is answer',
  });
export type EvalCase = z.infer<typeof evalCaseSchema>;

export class DatasetError extends Error {}

/**
 * One JSON object per non-blank line. Errors name file:line and the failing field paths, never
 * the line's content (questions may hold fake PII, and logs must not carry content).
 */
export function parseDataset(text: string, file: string): EvalCase[] {
  const cases: EvalCase[] = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const where = `${file}:${i + 1}`;
    let json: unknown;
    try {
      json = JSON.parse(line);
    } catch {
      throw new DatasetError(`${where}: invalid JSON`);
    }
    const parsed = evalCaseSchema.safeParse(json);
    if (!parsed.success) {
      const fields = parsed.error.issues.map((x) => x.path.join('.') || '(line)').join(', ');
      throw new DatasetError(`${where}: invalid case (${fields})`);
    }
    cases.push(parsed.data);
  });
  return cases;
}

/** Parses every file and rejects an id used twice, also across files. */
export function parseDatasets(files: { file: string; text: string }[]): EvalCase[] {
  const seen = new Map<string, string>();
  const all: EvalCase[] = [];
  for (const { file, text } of files) {
    for (const c of parseDataset(text, file)) {
      const first = seen.get(c.id);
      if (first) throw new DatasetError(`${file}: duplicate case id "${c.id}" (first in ${first})`);
      seen.set(c.id, file);
      all.push(c);
    }
  }
  return all;
}
