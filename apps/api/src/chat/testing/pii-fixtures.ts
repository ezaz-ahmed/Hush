import { expect } from 'vitest';
import type { PiiCategory } from '../../redaction/redact.js';

/** Fictional values only. Each must be caught by `redact()` (asserted in the int tests). */
export const PII = {
  EMAIL: ['jane.tan@example.com'],
  PHONE: ['+65 9123 4567', '+44 20 7946 0958'],
  NRIC: ['S1234567D'],
  DOB: ['3 March 1990'],
  NAME: ['Tan Wei Ming', 'Sarah Lim'],
} satisfies Record<PiiCategory, string[]>;

/** One patient message holding every value in `PII`. */
export const PII_MESSAGE =
  `My name is Tan Wei Ming, born on 3 March 1990, NRIC S1234567D. ` +
  `Email jane.tan@example.com or call +65 9123 4567 / +44 20 7946 0958. ` +
  `Dr Sarah Lim said to ask: what is the clinic opening hours marker-7f3a`;

/** Fails if any PII value (phones also digits-only) appears anywhere in the serialised thing. */
export const expectNoPii = (thing: unknown) => {
  const haystack = JSON.stringify(thing).toLowerCase();
  const needles = [...Object.values(PII).flat(), ...PII.PHONE.map((p) => p.replace(/\D/g, ''))];
  for (const v of needles) expect(haystack, `raw PII leaked: ${v}`).not.toContain(v.toLowerCase());
};
