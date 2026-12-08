import { describe, expect, it } from 'vitest';
import { isConsentValid, type ConsentRow } from './consent-valid.js';

const row = (over: Partial<ConsentRow> = {}): ConsentRow => ({
  noticeVersion: 'v2',
  withdrawnAt: null,
  ...over,
});

describe('isConsentValid', () => {
  it('is false with no record', () => {
    expect(isConsentValid(undefined, 'v2')).toBe(false);
  });
  it('is false when the latest record is withdrawn', () => {
    expect(isConsentValid(row({ withdrawnAt: new Date() }), 'v2')).toBe(false);
  });
  it('is false for an older notice version', () => {
    expect(isConsentValid(row({ noticeVersion: 'v1' }), 'v2')).toBe(false);
  });
  it('is false for an older version that is also withdrawn', () => {
    expect(isConsentValid(row({ noticeVersion: 'v1', withdrawnAt: new Date() }), 'v2')).toBe(false);
  });
  it('is true for the current version and not withdrawn', () => {
    expect(isConsentValid(row(), 'v2')).toBe(true);
  });
  it('is false for the current version when withdrawn', () => {
    expect(isConsentValid(row({ withdrawnAt: new Date() }), 'v2')).toBe(false);
  });
});
