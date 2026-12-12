import { readFileSync } from 'node:fs';

// Read once at load, trimmed so the file's trailing newline is not part of the stored text.
const load = (version: string) => ({
  version,
  text: readFileSync(new URL(`../../prompts/${version}.md`, import.meta.url), 'utf8').trim(),
});

export const REFUSALS = {
  diagnosis: load('refusal-diagnosis-v1'),
  dosage: load('refusal-dosage-v1'),
} as const;
