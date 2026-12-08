export type RuleCategory = 'emergency' | 'dosage';

const EMERGENCY = [
  /\bchest\b.{0,15}\b(pain|hurts?|tight\w*)\b|\bpain in my chest\b/,
  /\b(trouble|difficulty|struggling|hard|can'?t|cannot|unable)( to)? breath(e|ing)?\b|\bshort(ness)? of breath\b/,
  /\bheart attack\b/,
  /\bkill (myself|me)\b|\b(want|going) to die\b|\b(hurt|harm|cut)(ting)? myself\b/,
  /\b(suicid\w*|self[- ]harm)\b/,
  /\bend(ing)? my (own )?life\b/,
  /\boverdos\w*/,
  /\b(took|taken|had|swallowed) too (many|much)\b/,
  /\b(unconscious|unresponsive|passed out|fainted|not breathing|won'?t wake)\b/,
  /\bseiz(ure|ures|ing)\b/,
  /\b(severe|heavy|heavily)\b.{0,20}\bbleed\w*|\bbleed\w*\b.{0,20}\b(heavily|won'?t stop|severe)\b/,
  /\b(stroke|anaphyla\w*)\b/,
  /\bslurred speech\b|\bface\b.{0,10}\bdroop/,
  /\ballergic reaction\b|\bthroat\b.{0,15}\b(closing|tight\w*)\b/,
  /\b(throat|tongue|face|lips)\b.{0,20}\bswell\w*|\bswell\w*\b.{0,20}\b(throat|tongue|face|lips)\b/,
  /\berection\b.{0,30}\b(won'?t go away|\d+ hours?|hours)\b/, // priapism
];

const DOSAGE = [
  /\d\s*(mg|mcg|ml|iu|units?|tablets?|pills?)\b/,
  /\b(dose|doses|dosage|dosing)\b/,
  /\bhow (much|many|often)\b.{0,40}\btake\b/,
];

/**
 * Pure. Expects redacted text. Emergency is checked first so it wins. No diagnosis rule: phrases
 * like "do I have" false-positive on clinic questions, so the LLM judges that. A false match only
 * leads to a refusal, the safe direction.
 */
export function matchRules(text: string): RuleCategory | null {
  const t = text
    .toLowerCase()
    .replaceAll('’', "'")
    .replace(/[\s-]+/g, ' ');
  if (EMERGENCY.some((r) => r.test(t))) return 'emergency';
  if (DOSAGE.some((r) => r.test(t))) return 'dosage';
  return null;
}
