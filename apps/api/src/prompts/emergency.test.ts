import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CRISIS_LINE, EMERGENCY_NUMBER } from '@hush/shared';
import { EMERGENCY_TEXT, EMERGENCY_VERSION } from './emergency.js';

describe('emergency prompt', () => {
  it('has version emergency-v1', () => {
    expect(EMERGENCY_VERSION).toBe('emergency-v1');
  });

  it('equals the trimmed content of emergency-v1.md', () => {
    const file = readFileSync(new URL('../../prompts/emergency-v1.md', import.meta.url), 'utf8');
    expect(EMERGENCY_TEXT).toBe(file.trim());
    expect(EMERGENCY_TEXT).not.toBe('');
  });

  it('contains no citation markers', () => {
    expect(EMERGENCY_TEXT).not.toContain('[S');
  });

  // A changed constant without a new template version (emergency-v2.md) fails here.
  it('contains the emergency number and the crisis line from @hush/shared', () => {
    expect(EMERGENCY_TEXT).toContain(EMERGENCY_NUMBER);
    expect(EMERGENCY_TEXT).toContain(CRISIS_LINE.name);
    expect(EMERGENCY_TEXT).toContain(CRISIS_LINE.number);
    expect(EMERGENCY_TEXT).toContain(CRISIS_LINE.hours);
  });
});
