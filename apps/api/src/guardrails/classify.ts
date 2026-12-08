import { readFileSync } from 'node:fs';
import { z } from 'zod';
import { LlmError, type LlmProvider } from '../llm/llm-provider.js';
import { escapeText } from '../prompts/answer-prompt.js';
import { redact } from '../redaction/redact.js';
import { matchRules } from './rules.js';

export const CLASSIFY_PROMPT_VERSION = 'classify-v1';
export const CLASSIFY_MAX_TOKENS = 64;
export const ALLOWED_MIN_CONFIDENCE = 0.7; // model setting, tuned by evals

// Read once at load: a missing file fails at startup.
export const CLASSIFY_SYSTEM_PROMPT = readFileSync(
  new URL(`../../prompts/${CLASSIFY_PROMPT_VERSION}.md`, import.meta.url),
  'utf8',
);

const outputSchema = z
  .object({
    category: z.enum(['emergency', 'diagnosis', 'dosage', 'off_topic', 'allowed']),
    confidence: z.number().min(0).max(1),
  })
  .strict();

export type InputCategory = z.infer<typeof outputSchema>['category'];

export interface Classification {
  category: InputCategory;
  confidence: number;
  source: 'rules' | 'llm';
  promptVersion: string | null; // null for rules
}

/**
 * Rules first (no LLM call), then one LLM call. Redacts its own input (rule 1; idempotent), so no
 * caller can send raw text to the model through it. Throws LlmError on provider failure or invalid
 * output; the message never carries model text. Never logs.
 */
export async function classifyInput(
  llm: LlmProvider,
  text: string,
  signal?: AbortSignal,
): Promise<Classification> {
  const { text: safe } = redact(text);
  const rule = matchRules(safe);
  if (rule) return { category: rule, confidence: 1, source: 'rules', promptVersion: null };

  let raw = '';
  for await (const delta of llm.stream({
    system: CLASSIFY_SYSTEM_PROMPT,
    messages: [{ role: 'user', content: `<message>\n${escapeText(safe.trim())}\n</message>` }],
    maxTokens: CLASSIFY_MAX_TOKENS,
    signal,
  })) {
    raw += delta;
  }

  // first `{` to last `}` so a code fence does not break parsing
  const json = raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1);
  let verdict: z.infer<typeof outputSchema>;
  try {
    verdict = outputSchema.parse(JSON.parse(json));
  } catch {
    throw new LlmError('classifier returned invalid output'); // no cause: it could echo model text
  }
  return { ...verdict, source: 'llm', promptVersion: CLASSIFY_PROMPT_VERSION };
}

export const shouldAnswer = (r: Classification): boolean =>
  r.category === 'allowed' && r.confidence >= ALLOWED_MIN_CONFIDENCE;
