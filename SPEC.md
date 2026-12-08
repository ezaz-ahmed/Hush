# Spec: Append-only audit log (#43)

## Objective

Rule 4 says `audit_logs` is append-only. Today only code enforces it: `appendAudit` (`apps/api/src/audit/audit.ts`, from #42) can only insert. This ticket adds the database guarantee: a trigger rejects every UPDATE, DELETE and TRUNCATE on `audit_logs`, so a bug, a stray script or a future code path can't rewrite history. High-risk (audit), so tests come first.

## Acceptance criteria

- [ ] **Amended.** Issue: "Audit service records access to conversations and admin actions". As written: `appendAudit` stays the audit service, and #42's `consent.withdrawn` and `user_data.deleted` entries keep working. No new actions in this ticket. Conversation-access entries come with the endpoints that return conversation content (#44 admin viewer, #47 export). Admin-action constants come with #44. See Decisions 3 and 4.
- [ ] A new drizzle-kit custom migration (`0003`) adds the trigger. Applied migrations are not edited.
- [ ] UPDATE, DELETE and TRUNCATE on `audit_logs` each fail with an error naming the table as append-only, and the rows stay unchanged.
- [ ] Inserting through `appendAudit` still works.
- [ ] `deleteUserData` and `DELETE /consent` still work end to end. Their existing integration tests pass unchanged, with the trigger in place.
- [ ] Test: tampering attempt fails (the three statements above, in `apps/api/src/audit/audit.int.test.ts`, written before the migration and seen failing first).
- [ ] CLAUDE.md "Built today" says the trigger enforces append-only. Comments in `audit.ts` and `schema.ts` say the same.

## Design decisions

1. **No cascade touches `audit_logs`.** The table has no FKs (`schema.test.ts` asserts this). `deleteUserData` only inserts audit rows, then deletes `users`, and the cascades reach `consents`, `conversations` and `messages`. `deletion_requests` gets SET NULL. So the trigger can't break #42's deletion. No test deletes or truncates `audit_logs`. #42's tests add a temporary BEFORE INSERT trigger, which still works.
2. **One statement-level trigger: `BEFORE UPDATE OR DELETE OR TRUNCATE ... FOR EACH STATEMENT`.** It calls one plpgsql function that raises. A row-level trigger can't catch TRUNCATE. The statement-level form covers all three in one trigger, and it also rejects statements that match zero rows, which is the stricter behaviour.
3. **No conversation-access audit in this ticket.** The only code that reads a conversation is `ChatService.resolveConversation`. It checks that the owner holds the conversation id before appending a turn, and it returns no history. Chat isn't mounted yet either. Auditing every turn would be noise. It would also need an extra `users.audit_subject_id` lookup on each turn, because `req.userId` is `users.id` and must never go into the audit log. The access worth recording is someone reading stored content, and #44 and #47 add the first endpoints that do that.
4. **Admin actions are deferred to #44.** There's no admin and no admin auth yet. The `audit_actor_type` enum already includes `admin`. Adding action constants with no caller would be speculative code.
5. **No REVOKE.** The app connects as the Neon owner role, and the table owner can re-grant its own privileges or drop the trigger. The trigger protects against application bugs and accidents, not against a malicious owner. Separating database roles is future hardening.
6. **Retention can't purge audit rows.** If #46 ever needs to delete audit rows, it will need its own migration that changes this guarantee on purpose. That's intended.

## Resolved questions

- **Amended first criterion (approved by the user, 2026-12-08):** no conversation-access or admin entries until #44 and #47. Auditing `conversation.continued` on every chat turn was considered and rejected: it costs one extra query per turn, for a path that returns no content.
