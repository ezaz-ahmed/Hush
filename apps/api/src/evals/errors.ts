import { EmbeddingError } from '../embedding/embedding-provider.js';
import { DatasetError } from './dataset.js';

/** Filtered message only: no stack or driver text, which could carry connection details. */
export function evalErrorMessage(err: unknown): string {
  if (err instanceof DatasetError || err instanceof EmbeddingError) return err.message;
  if (err instanceof Error && /^(evals:|Invalid env:)/.test(err.message)) return err.message;
  const code = (err as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? `eval failed ${code}` : 'eval failed';
}
