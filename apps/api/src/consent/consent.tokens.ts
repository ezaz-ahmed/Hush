import type { ConsentPurpose } from '@hush/shared';
import type { ConsentRow } from './consent-valid.js';

/** Read side of the consent repository (built in T6); the guard depends only on this. */
export interface ConsentReader {
  latest(userId: string, purpose: ConsentPurpose): Promise<ConsentRow | undefined>;
}

export const CONSENT_READER = Symbol('CONSENT_READER');
