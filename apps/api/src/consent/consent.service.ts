import { Injectable } from '@nestjs/common';
import {
  PRIVACY_NOTICE_VERSION,
  type ConsentPurpose,
  type ConsentRecord,
  type DeletionReceipt,
} from '@hush/shared';
import { ConsentRepository } from './consent.repository.js';

@Injectable()
export class ConsentService {
  constructor(private readonly repo: ConsentRepository) {}

  /**
   * Records consent for the current notice version. A missing or deleted user id gets a
   * fresh user: a deleted id is never reused.
   */
  grant(
    userId: string | undefined,
    purpose: ConsentPurpose,
  ): Promise<{ record: ConsentRecord; userId: string }> {
    return this.repo.transaction(async (tx) => {
      const id = userId && (await tx.userExists(userId)) ? userId : await tx.createUser();
      const row = await tx.insertConsent(id, purpose, PRIVACY_NOTICE_VERSION);
      return {
        userId: id,
        record: {
          purpose,
          noticeVersion: row.noticeVersion,
          grantedAt: row.grantedAt.toISOString(),
        },
      };
    });
  }

  /** Deletes all of a user's data if they hold an active chat consent (any notice version). */
  withdraw(userId: string): Promise<DeletionReceipt | 'no-consent' | 'no-user'> {
    return this.repo.transaction(async (tx) => {
      const user = await tx.lockUser(userId);
      if (!user) return 'no-user';
      if (!(await tx.latestActive(userId))) return 'no-consent';
      return tx.deleteUserData(user, 'consent-withdrawn');
    });
  }
}
