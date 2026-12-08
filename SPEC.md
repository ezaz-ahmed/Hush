# Spec: Consent withdrawal triggers data deletion

## Objective

A patient who withdraws consent must lose all stored chat data, and the system must keep a record that this happened without keeping anything that identifies them. The web already calls `DELETE /api/consent` from the my-data page (#36) and expects a deletion receipt, but the API has no such endpoint. This ticket adds:

1. **`DELETE /consent`**: withdraws the caller's active `chat` consent and deletes their data in the same request.
2. **Deletion**: one database transaction that records a `deletion_requests` row, appends no-PII `audit_logs` entries, and deletes the `users` row. The existing FK cascades then remove `consents`, `conversations` and `messages`.
3. **A deletion step `#47` can reuse** for `DELETE /me`, so the delete logic is written once.

**Acceptance criteria (from issue #42):**

- [ ] Withdrawal creates a deletion request
- [ ] Deletion job removes conversations and messages
- [ ] Audit log entry recorded (without PII)

Amended, with reason:

- "Deletion job" means **a synchronous deletion inside the withdrawal transaction**, not a queued or scheduled worker. Reasons: no queue or scheduler exists (`@nestjs/schedule` arrives with #46), the data set per user is small, and one transaction is all-or-nothing. A crash can't leave a half-deleted user or a pending request that nobody picks up. The `deletion_requests` row is still written and gets `completed_at` in the same transaction, so a later async job could take over without a schema change. See Decision 1.
- Deletion also removes the user's `consents` rows and the `users` row, not only conversations and messages. Reason: the #36 contract says `DELETE /consent` does "the same deletion as `DELETE /me`", and the web copy promises "Withdrawing consent also deletes all your data".

Added, with reason:

- [ ] The response clears the `hush_uid` cookie. Reason: the cookie would point at a deleted user. A later `POST /consent` already creates a fresh user (#41), but there's no reason to keep a dead identifier in the browser.
- [ ] Concurrent or repeated withdrawals delete once. Reason: a double submit must not write two deletion requests or two sets of audit entries.

**What exists today (checked in the code):**

| Piece                       | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DB (`0002`)                 | `consents.user_id` and `conversations.user_id` → `users.id` **ON DELETE CASCADE**. `messages.conversation_id` → `conversations.id` **CASCADE** (`0001`). `deletion_requests(id, user_id NULL → users ON DELETE SET NULL, requested_at default now(), completed_at)`. `audit_logs(id, actor_type enum user/admin/system, actor_id text, action text, resource_type text, resource_id uuid, created_at clock_timestamp())` has **no FKs**. `users.audit_subject_id` is the only user id allowed in `audit_logs` (#14). |
| #14 design                  | "The deletion job (#42/#47) sets `completed_at` and deletes the user in **one transaction**; Postgres then nulls `user_id`." Audit rows stay unchanged and become unlinkable once the `users` row is gone.                                                                                                                                                                                                                                                                                                           |
| `@hush/shared` `my-data.ts` | `deletionReceiptSchema = z.strictObject({ requestedAt: datetime })`. No change needed.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Web `my-data-client.ts`     | `withdrawConsent(signal)`: `DELETE /api/consent`, no body. Any non-2xx or a body that fails `deletionReceiptSchema` is `{ ok: false }`. On success the page shows "Your data is being deleted. You will need to agree to the privacy notice again…".                                                                                                                                                                                                                                                                 |
| Web my-data page            | Shows the "Withdraw consent" button only when `GET /consent` returns a record, which means the latest `chat` row is not withdrawn. That includes a record for an older notice version.                                                                                                                                                                                                                                                                                                                               |
| #36 contract for #42        | `DELETE /consent` → **202** `deletionReceiptSchema`. "Sets `withdrawn_at` on the active `chat` consent, then the same deletion as `DELETE /me`. 404 if no active consent." Audit rows never deleted; append a no-PII entry.                                                                                                                                                                                                                                                                                          |
| `ConsentController`         | `GET`/`POST /consent`, `@UseGuards(IdentityGuard)` on the class, `@UserId()` gives 401 without a valid cookie. `JsonThrottlerGuard` on `POST` only.                                                                                                                                                                                                                                                                                                                                                                  |
| `ConsentRepository`         | The only code that touches `consents`. Exposes `latest()` and `transaction(fn)`, which hands `fn` a narrow tx interface (`userExists`, `createUser`, `insertConsent`).                                                                                                                                                                                                                                                                                                                                               |
| `MessageRepository`         | Insert and owned-lookup only. No delete. Content is plaintext until #45.                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Identity                    | `USER_COOKIE = 'hush_uid'`, `USER_COOKIE_OPTIONS` (signed, httpOnly, secure, lax, `path: '/'`). `IdentityGuard` doesn't touch the DB, so a validly signed cookie for a deleted user still sets `req.userId`.                                                                                                                                                                                                                                                                                                         |
| Audit                       | Table only. No audit writer or service, and no append-only trigger (both #43).                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `ChatModule`                | Still unmounted (waits for #49 to #51). `ConsentGuard` blocks chat for a user with no consent rows.                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Out of scope:**

| Ticket | Covers                                                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------------- |
| #43    | Audit service, the append-only DB trigger and its tampering test, audit entries for consent grant and for data access.  |
| #45    | Field-level encryption of `messages.content`.                                                                           |
| #46    | Scheduled retention job, `@nestjs/schedule`.                                                                            |
| #47    | `GET /me/data`, `DELETE /me`. #47 reuses the deletion step built here.                                                  |
| #86    | Rate limiting or CSRF hardening for `DELETE /consent` (cookie is `SameSite=Lax`; a cross-site `DELETE` can't carry it). |

Also out: any web change, since the web already matches the contract. Also out: a migration, purposes other than `chat`, async or retrying deletion, and an admin view of deletion requests.

## Design

### Endpoint

| Method, path      | Request         | Success                                                                           | Errors                                                                                                                                                                 |
| ----------------- | --------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DELETE /consent` | cookie, no body | **202** `deletionReceiptSchema` `{ requestedAt }`; `Set-Cookie` clears `hush_uid` | 401 no valid cookie (`@UserId()`, unchanged). 404 no active consent: no row, latest withdrawn, or user already deleted. 500 on DB failure (Nest default body, no ids). |

"Active" means the latest `chat` row (same ordering as `latest()`) has `withdrawn_at IS NULL`, **for any notice version**. This matches what `GET /consent` returns and so when the web shows the button. A patient on a stale notice can still withdraw.

202 follows the #36 contract. The web accepts any 2xx (Decision 2). `requestedAt` is `deletion_requests.requested_at` as an ISO string.

The cookie is cleared with `reply.clearCookie(USER_COOKIE, { path: '/' })`, using the same path as `USER_COOKIE_OPTIONS`. It is cleared on 202, and on 404 **only when the cookie's user no longer exists** (a dead identifier). On 404 for an existing user with no active consent, the cookie is left as it is (Decision 4).

The controller stays thin: `@Delete()` → `ConsentService.withdraw(userId)` returns a receipt (202 plus the cleared cookie), `'no-consent'` (404, cookie untouched) or `'no-user'` (404 plus the cleared cookie). `@HttpCode(202)` on the handler.

### Order of guarantees (one transaction, `ConsentRepository.transaction`)

1. **Lock the user:** `SELECT id, audit_subject_id FROM users WHERE id = $1 FOR UPDATE`. No row → return `null` (404). The lock serialises concurrent withdrawals. The second one waits, then finds no row and returns 404. A concurrent chat insert into `conversations` for this user waits on the FK and then fails, so no orphan rows can appear after commit.
2. **Check active consent:** latest `chat` row not withdrawn, else `null` (404). Nothing is written on any 404 path.
3. **Insert `deletion_requests(user_id)`** returning `id, requested_at`.
4. **Append audit entries** (insert only, see below), with the pseudonym read in step 1.
5. **Delete the `users` row.** Cascades remove `consents`, `conversations` and `messages`. `deletion_requests.user_id` is set to NULL.
6. **Set `deletion_requests.completed_at = clock_timestamp()`** by request id. `clock_timestamp()` rather than `now()`, so `completed_at >= requested_at` reflects real time.
7. Commit, then the controller clears the cookie and returns 202.

Any error rolls back every step. The user, their consent (still active), conversations and messages are untouched, no deletion request or audit row survives, and the client gets 500 and may retry. So a deletion request either completes or never existed. There is no `pending` state to recover.

**`consents.withdrawn_at` is not set.** The `consents` rows are deleted in step 5 in the same transaction, so a `withdrawn_at` update would never be visible to anyone. The durable record of the withdrawal is the audit entry. This differs from the #36 contract text; see Conflicts and Decision 3.

### Audit entries (`apps/api/src/audit/`, new, insert only)

A plain function `appendAudit(tx, entry)` with typed constants for `action` and `resource_type`. **No update or delete function exists** (rule 4). #43 builds its service and trigger on top of it. Two entries, both in the transaction (Decision 5):

| actor_type | actor_id                      | action              | resource_type      | resource_id             |
| ---------- | ----------------------------- | ------------------- | ------------------ | ----------------------- |
| `user`     | the user's `audit_subject_id` | `consent.withdrawn` | `consent`          | `null`                  |
| `system`   | `null`                        | `user_data.deleted` | `deletion_request` | the deletion request id |

No `users.id`, cookie value, notice version, IP, message content or counts. `audit_subject_id` stops being linkable once the `users` row is deleted in step 5 (#14 design).

### Deletion step (`apps/api/src/deletion/`, new)

`deleteUserData(tx, user: { id, auditSubjectId }, reason)` runs steps 3 to 6 and returns `{ requestedAt }`. `ConsentRepository.transaction` gains `lockUser`, `latestActive` and the call to this step. #47 calls the same function with its own reason and audit action. The `reason` only picks the audit action constant and isn't stored anywhere else.

Messages are removed **by FK cascade**, not through `MessageRepository`. A cascade never reads or writes `content`, so it doesn't conflict with the rule that content goes through the repository layer. It also stays correct after #45 encrypts the column. See Conflicts.

### Data model

**No migration.** The cascades, `ON DELETE SET NULL` and indexes from `0002` cover every step. The append-only trigger stays with #43.

### Files touched

| File                                                                               | Change                                                                              |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `apps/api/src/audit/audit.ts` (new) + test                                         | `appendAudit`, action and resource-type constants                                   |
| `apps/api/src/deletion/delete-user-data.ts` (new) + int test                       | steps 3 to 6                                                                        |
| `apps/api/src/consent/consent.repository.ts`                                       | tx gains `lockUser`, `latestActive`, `deleteUserData`                               |
| `apps/api/src/consent/consent.service.ts` (+ test)                                 | `withdraw(userId): Promise<DeletionReceipt \| 'no-consent' \| 'no-user'>`           |
| `apps/api/src/consent/consent.controller.ts`                                       | `@Delete()` handler, 202, clears cookie                                             |
| `apps/api/src/consent/consent.int.test.ts` or `consent-withdraw.int.test.ts` (new) | integration and privacy tests below                                                 |
| `CLAUDE.md`                                                                        | "Built today": `DELETE /consent` with synchronous deletion and no-PII audit entries |

## Commands

```bash
pnpm --filter @hush/api exec vitest run --project unit src/consent src/audit
pnpm test:int                      # Testcontainers; needs Docker
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy (tests first: high-risk)

Every test below is written and seen failing before the code it covers.

**Unit (Vitest):**

- `ConsentService.withdraw` with a fake tx: calls happen in the order lock → check → delete. No user or no active consent returns `null` and calls no write. A latest row that is stale-version but not withdrawn still deletes.
- Controller: 202 with a receipt and `Set-Cookie` clearing `hush_uid` (`Max-Age=0` or a past `Expires`, `Path=/`). `'no-consent'` → 404 with no `Set-Cookie`. `'no-user'` → 404 with `Set-Cookie` clearing `hush_uid`.
- `appendAudit`: only accepts the typed constants. The module exports no update or delete function.

**Integration (Testcontainers, real Fastify app via `configureApp`, `inject`, real signed cookies):**

- No cookie → 401. Forged cookie → 401. Cookie for a user with no consent → 404. Latest withdrawn (set directly in the DB) → 404. In every case: no `deletion_requests` row, no `audit_logs` row, nothing deleted.
- **Privacy, deleted user leaves no trace.** Seed user A (consent, two conversations, messages written through `MessageRepository` with recognisable content) and user B (same). `DELETE /consent` as A → 202, body parses with `deletionReceiptSchema`, cookie cleared. Then:
  - zero `users`, `consents` and `conversations` rows for A's id, and zero `messages` for A's former conversation ids;
  - B's rows all intact;
  - exactly one `deletion_requests` row: `user_id IS NULL`, `completed_at IS NOT NULL`, `completed_at >= requested_at`, and `requested_at` equal to the receipt;
  - exactly the two audit rows from the table above. `actor_id` equals A's former `audit_subject_id`, and `resource_id` equals the request id;
  - **no PII in the audit rows:** serialise every audit row and assert it doesn't contain A's `users.id`, the cookie value, or any seeded message text. Also assert no `users` row still has A's `audit_subject_id`, so the pseudonym is unlinkable.
- After deletion, with A's old cookie: `GET /consent` → 404. `DELETE /consent` → 404 with the cookie cleared and no new audit or request rows. `POST /consent` → 201 with a **new** user id. Chat with the old cookie (test-built `ChatModule`) → 403, with zero provider calls.
- **Stale version:** latest row `v0`, not withdrawn → 202, deleted.
- **Concurrency:** two parallel `DELETE`s with A's cookie → one 202 and one 404, one request row, two audit rows.
- **Atomicity:** force a failure after step 3. For example, the test creates a test-only trigger on `audit_logs` that raises. Result: 500, and A's user, consent, conversations and messages are intact, with no `deletion_requests` or `audit_logs` row. The trigger is dropped afterwards.
- No log line contains A's user id, cookie value or message content (Logger spy, as in #40 and #41).

## Non-negotiables touched

- **Rule 2 (high-risk):** audit rows and error bodies carry only the pseudonym, constants and the request id. The endpoint logs nothing user-identifying.
- **Rule 3 (high-risk):** withdrawal is enforced server-side. After it, the guard has no consent to pass.
- **Rule 4 (high-risk):** insert-only audit writer, and nothing updates or deletes `audit_logs`. The DB trigger is #43. The PR states that until #43, append-only is a code rule only.
- Retention (high-risk): deletion is irreversible. The PR calls this out and lists the cascade path.

## Boundaries

- Always: tests first. One transaction for all steps. Fail closed (no active consent → 404, nothing written). Only `audit_subject_id` in `audit_logs`.
- Ask first: any migration. Any async, queued or scheduled deletion. Changing the #36 contract (status code, body, path). Mounting `ChatModule`. Any new dependency (none expected).
- Never: an UPDATE or DELETE on `audit_logs`. Write `users.id`, message content or the cookie to logs or audit rows. Commit a `deletion_requests` row without `completed_at`. Read or write `messages.content` outside `MessageRepository`.

## Conflicts

1. **#36 contract vs. cascade:** #36 says "Sets `withdrawn_at` … then the same deletion". The same transaction deletes the `consents` rows, so `withdrawn_at` would never be observable. The spec skips the update and records the withdrawal in `audit_logs` (Decision 3).
2. **Issue "deletion job" vs. minimal scope:** this spec deletes synchronously (Decision 1).
3. **Audit before #43:** the issue needs an audit entry, but the audit service and append-only trigger belong to #43, and #41 deferred audit writes to #43. This spec adds the smallest insert-only writer (Decision 5).
4. **CLAUDE.md "message content only through the repository layer"** vs. FK cascade. The cascade never touches content, so the spec treats it as compliant.

## Decisions (user, 2026-12-08)

1. **Synchronous deletion** in the request transaction satisfies "deletion job". No worker.
2. **202** kept (the #36 contract).
3. **`withdrawn_at` is not set**; the audit entry is the durable record.
4. **Cookie on 404:** cleared only when the cookie's user no longer exists; left alone when the user exists but has no active consent.
5. **Two audit entries**, and the minimal insert-only writer lands in this ticket; #43 builds on it. The PR states append-only is enforced by code only until #43's trigger.
6. **No rate limit** on `DELETE /consent` here; #86 owns it.
