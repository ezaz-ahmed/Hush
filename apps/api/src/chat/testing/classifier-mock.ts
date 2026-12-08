import { MockLlmProvider } from '../../llm/mock-llm-provider.js';
import type { InputCategory } from '../../guardrails/classify.js';

/** A classifier LLM that always replies with this verdict. */
export const classifierReplying = (category: InputCategory, confidence = 1) =>
  new MockLlmProvider([JSON.stringify({ category, confidence })]);
