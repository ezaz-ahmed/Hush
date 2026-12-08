import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import type { ConsentPurpose } from '@hush/shared';
import { DB, type Db } from '../database/database.module.js';
import { consents, users } from '../database/schema.js';
import { deleteUserData, type DeletionReason } from '../deletion/delete-user-data.js';
import type { ConsentRow } from './consent-valid.js';
import type { ConsentReader } from './consent.tokens.js';

/** Writes available inside one grant transaction. */
export interface ConsentTx {
  userExists(id: string): Promise<boolean>;
  createUser(): Promise<string>;
  insertConsent(
    userId: string,
    purpose: ConsentPurpose,
    noticeVersion: string,
  ): Promise<{ noticeVersion: string; grantedAt: Date }>;
  /** Row-locks the user so concurrent withdrawals serialise; null when the user is gone. */
  lockUser(userId: string): Promise<{ id: string; auditSubjectId: string } | null>;
  /** Latest `chat` consent of any notice version, or null if none or withdrawn. */
  latestActive(userId: string): Promise<ConsentLatest | null>;
  deleteUserData(
    user: { id: string; auditSubjectId: string },
    reason: DeletionReason,
  ): Promise<{ requestedAt: string }>;
}

/** The one "latest consent" rule, shared by reads and the withdrawal transaction. */
async function selectLatest(
  db: Pick<Db, 'select'>,
  userId: string,
  purpose: ConsentPurpose,
): Promise<ConsentLatest | undefined> {
  const [row] = await db
    .select({
      purpose: consents.purpose,
      noticeVersion: consents.noticeVersion,
      grantedAt: consents.grantedAt,
      withdrawnAt: consents.withdrawnAt,
    })
    .from(consents)
    .where(and(eq(consents.userId, userId), eq(consents.purpose, purpose)))
    .orderBy(desc(consents.grantedAt), desc(consents.id))
    .limit(1);
  return row;
}

/** What GET /consent needs; also a ConsentRow for the guard. */
export interface ConsentLatest extends ConsentRow {
  purpose: ConsentPurpose;
  grantedAt: Date;
}

/** The only code that touches `consents`. Rows are history: a newer row supersedes, none is rewritten. */
@Injectable()
export class ConsentRepository implements ConsentReader {
  constructor(@Inject(DB) private readonly db: Db) {}

  latest(userId: string, purpose: ConsentPurpose): Promise<ConsentLatest | undefined> {
    return selectLatest(this.db, userId, purpose);
  }

  transaction<T>(fn: (tx: ConsentTx) => Promise<T>): Promise<T> {
    return this.db.transaction((t) =>
      fn({
        userExists: async (id) => {
          const [row] = await t.select({ id: users.id }).from(users).where(eq(users.id, id));
          return row !== undefined;
        },
        createUser: async () => {
          const [row] = await t.insert(users).values({}).returning({ id: users.id });
          if (!row) throw new Error('insert returned no row');
          return row.id;
        },
        insertConsent: async (userId, purpose, noticeVersion) => {
          const [row] = await t
            .insert(consents)
            .values({ userId, purpose, noticeVersion })
            .returning({ noticeVersion: consents.noticeVersion, grantedAt: consents.grantedAt });
          if (!row) throw new Error('insert returned no row');
          return row;
        },
        lockUser: async (userId) => {
          const [row] = await t
            .select({ id: users.id, auditSubjectId: users.auditSubjectId })
            .from(users)
            .where(eq(users.id, userId))
            .for('update');
          return row ?? null;
        },
        latestActive: async (userId) => {
          const row = await selectLatest(t, userId, 'chat');
          return row && row.withdrawnAt === null ? row : null;
        },
        deleteUserData: (user, reason) => deleteUserData(t, user, reason),
      }),
    );
  }
}
