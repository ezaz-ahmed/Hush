import { describe, expect, it } from 'vitest';
import { EmbeddingError } from '../embedding/embedding-provider.js';
import { DatasetError } from './dataset.js';
import { evalErrorMessage } from './errors.js';

describe('evalErrorMessage', () => {
  it('passes our own messages through', () => {
    expect(evalErrorMessage(new DatasetError('seed.jsonl:2: invalid JSON'))).toBe(
      'seed.jsonl:2: invalid JSON',
    );
    expect(evalErrorMessage(new EmbeddingError('embedding request failed: status 429'))).toBe(
      'embedding request failed: status 429',
    );
    expect(evalErrorMessage(new Error('evals: refusing to run with NODE_ENV=production'))).toBe(
      'evals: refusing to run with NODE_ENV=production',
    );
    expect(evalErrorMessage(new Error('Invalid env: ANTHROPIC_API_KEY'))).toBe(
      'Invalid env: ANTHROPIC_API_KEY',
    );
  });

  it('hides everything else, keeping only a string code', () => {
    const pg = Object.assign(new Error('password for user bob at db.host'), {
      code: 'ECONNREFUSED',
    });
    expect(evalErrorMessage(pg)).toBe('eval failed ECONNREFUSED');
    expect(evalErrorMessage(new Error('boom'))).toBe('eval failed');
    expect(evalErrorMessage(null)).toBe('eval failed');
    expect(evalErrorMessage({ code: 42 })).toBe('eval failed');
  });
});
