/** Strict shape: uppercase, contiguous. Not word-bounded: embedded in a longer run still matches (fail closed). Redacted whatever the checksum. */
const NRIC_STRICT_PATTERN = /[STFGM]\d{7}[A-Z]/g;

/** Loose shape: any case, optional single space or hyphen between parts. Needs a valid checksum. */
const NRIC_LOOSE_PATTERN = /\b[STFGM][ -]?\d{7}[ -]?[A-Z]\b/gi;

const WEIGHTS = [2, 7, 6, 5, 4, 3, 2];
const OFFSETS: Record<string, number> = { S: 0, T: 4, F: 0, G: 4, M: 3 };
const ST_TABLE = 'JZIHGFEDCBA';
const FG_TABLE = 'XWUTRQPNMLK';
// M table and offset 3: https://github.com/IonBazan/NRIC/blob/master/src/NRIC.php (ICA has not published it)
const M_TABLE = 'XWUTRQPNJLK';

const TABLES: Record<string, string> = {
  S: ST_TABLE,
  T: ST_TABLE,
  F: FG_TABLE,
  G: FG_TABLE,
  M: M_TABLE,
};

export function isValidNric(id: string): boolean {
  const s = id.toUpperCase();
  if (!/^[STFGM]\d{7}[A-Z]$/.test(s)) return false;
  const prefix = s.charAt(0);
  let sum = OFFSETS[prefix] ?? 0;
  WEIGHTS.forEach((w, i) => {
    sum += Number(s.charAt(i + 1)) * w;
  });
  return TABLES[prefix]?.charAt(sum % 11) === s.charAt(8);
}

/**
 * Replaces every NRIC in `text` via `place(key, original)`, where `key` is the uppercased value without
 * separators. Strict shapes always match; loose shapes need a valid checksum. The global patterns stay
 * private so no caller can trip over their shared `lastIndex`.
 */
export function replaceNric(
  text: string,
  place: (key: string, original: string) => string,
): string {
  return text
    .replace(NRIC_STRICT_PATTERN, (m) => place(m.toUpperCase(), m))
    .replace(NRIC_LOOSE_PATTERN, (m) => {
      const key = m.replace(/[ -]/g, '').toUpperCase();
      return isValidNric(key) ? place(key, m) : m;
    });
}
