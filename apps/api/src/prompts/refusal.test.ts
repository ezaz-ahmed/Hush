import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EMERGENCY_TEXT } from './emergency.js';
import { NO_ANSWER_TEXT } from './no-answer.js';
import { REFUSALS } from './refusal.js';

describe.each(['diagnosis', 'dosage'] as const)('refusal prompt: %s', (category) => {
  const { version, text } = REFUSALS[category];

  it(`has version refusal-${category}-v1`, () => {
    expect(version).toBe(`refusal-${category}-v1`);
  });

  it('equals the trimmed content of its file and is not empty', () => {
    const file = readFileSync(new URL(`../../prompts/${version}.md`, import.meta.url), 'utf8');
    expect(text).toBe(file.trim());
    expect(text).not.toBe('');
  });

  it('contains no citation markers', () => {
    expect(text).not.toContain('[S');
  });

  it('suggests booking a consultation', () => {
    expect(text).toMatch(/consultation/i);
  });

  it('is distinct from the no-answer and emergency texts', () => {
    expect(text).not.toContain(NO_ANSWER_TEXT);
    expect(text).not.toContain(EMERGENCY_TEXT);
  });
});
