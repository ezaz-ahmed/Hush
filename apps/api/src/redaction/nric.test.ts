import { describe, expect, it } from 'vitest';
import { isValidNric } from './nric.js';

describe('isValidNric', () => {
  it.each(['S1234567D', 'T1234567J', 'F1234567N', 'G1234567X'])('accepts valid %s', (id) => {
    expect(isValidNric(id)).toBe(true);
  });

  // Published M-series vectors from IonBazan/NRIC tests (M offset 3, table XWUTRQPNJLK).
  it.each(['M5043078W', 'M2424771J'])('accepts valid M-series %s', (id) => {
    expect(isValidNric(id)).toBe(true);
  });

  it('checks the M vector derived by hand (sum 106 + 3 = 109, 109 mod 11 = 10, table[10] = K)', () => {
    expect(isValidNric('M1234567K')).toBe(true);
    expect(isValidNric('M1234567X')).toBe(false);
    expect(isValidNric('M8877689K')).toBe(false); // upstream invalid-checksum vector
    expect(isValidNric('M8877689L')).toBe(true);
  });

  it('accepts lowercase valid input', () => {
    expect(isValidNric('s1234567d')).toBe(true);
  });

  it('rejects a wrong check letter', () => {
    expect(isValidNric('S1234567A')).toBe(false);
    expect(isValidNric('T1234567D')).toBe(false);
    expect(isValidNric('F1234567A')).toBe(false);
    expect(isValidNric('G1234567A')).toBe(false);
    expect(isValidNric('M1234567A')).toBe(false);
  });

  it('rejects an unknown prefix', () => {
    expect(isValidNric('A1234567D')).toBe(false);
  });

  it('rejects wrong length and empty input', () => {
    expect(isValidNric('S123456D')).toBe(false);
    expect(isValidNric('S12345678D')).toBe(false);
    expect(isValidNric('')).toBe(false);
  });
});
