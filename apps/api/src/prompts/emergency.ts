import { readFileSync } from 'node:fs';

export const EMERGENCY_VERSION = 'emergency-v1';

// Read once at load, trimmed so the file's trailing newline is not part of the stored text.
export const EMERGENCY_TEXT = readFileSync(
  new URL(`../../prompts/${EMERGENCY_VERSION}.md`, import.meta.url),
  'utf8',
).trim();
