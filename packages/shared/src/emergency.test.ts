import { describe, expect, it } from 'vitest';
import { CRISIS_LINE, EMERGENCY_NUMBER } from './emergency.js';

describe('EMERGENCY_NUMBER', () => {
  it('is the Bangladesh national emergency number', () => {
    expect(EMERGENCY_NUMBER).toBe('999');
  });
});

describe('CRISIS_LINE', () => {
  it('is Kaan Pete Roi', () => {
    expect(CRISIS_LINE).toEqual({
      name: 'Kaan Pete Roi',
      number: '09612-119911',
      hours: '3pm–3am daily',
    });
  });
});
