import { Injectable } from '@nestjs/common';
import { PRIVACY_NOTICE_VERSION, type ConsentPurpose, type ConsentRecord } from '@hush/shared';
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
}
