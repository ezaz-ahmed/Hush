# Spec: Chat retry after meta stores the user message twice (#121)

## Objective

`ChatService.handle` stores the user message before it emits `meta`, so when a later step fails (classifier, embedding, LLM, citation storage) the web Retry (#32) resends the same text and a second, identical user row is stored. Fix it in the API with a client-supplied message id: one user send stores one user row, however often it is retried. Bug fix, so the regression tests are written first and fail first.

## Acceptance criteria

1. `chatRequestSchema` gains a **required** `clientMessageId: z.uuid()`. A request without it, or with a non-UUID, is a 400 before anything is stored.
2. `messages` gets a nullable `client_message_id uuid` column and a unique index on `(conversation_id, client_message_id)`, added by new migration `0004` (made with `db:generate`). Applied migrations are not edited. Assistant rows keep it `NULL`. Postgres treats NULLs as distinct, so they never clash.
3. `MessageRepository.insertUserMessage(conversationId, clientMessageId, content)` is one statement: `INSERT ... ON CONFLICT (conversation_id, client_message_id) DO UPDATE SET content = excluded.content RETURNING id`. On a retry it returns the existing row's id. It never reads first and then inserts.
4. A retry with the same `conversationId` + `clientMessageId` after a failure past `meta` leaves exactly one user row, and `meta.userMessageId` is the same id both times.
5. The retry runs the whole pipeline again: redaction first (rule 1), then the classifier and the emergency, refusal and no-answer branches (rule 5), retrieval and the LLM. Nothing is skipped because the row already existed.
6. Two identical requests sent at the same moment still give one user row (integration test with `Promise.all`).
7. The same `clientMessageId` in a **different** conversation is a new row. The id is only unique within a conversation.
8. Web: the user message's local `id` is a UUID made once per send (`onSubmit`). `onRetry` sends that same id. `streamChat` sends `clientMessageId`.
9. `clientMessageId` is never logged. It is random and not PII, but it adds nothing to the log.

## Design decisions

- **Why required.** Web and API ship together from one monorepo. If the id were optional, a client that left it out would quietly get duplicates back. Every test that posts to `/chat` is updated.
- **Why `DO UPDATE SET content` and not `DO NOTHING`.** `DO NOTHING ... RETURNING` gives no row on conflict, so it would need a second select. Updating the content makes the stored text the text actually being answered. A real client never changes the text, but this also covers one that reuses an id with new text. The id only matches inside a conversation the caller already owns (`resolveConversation`), so a user can rewrite only their own message.
- **Why the web makes its own UUID.** `crypto.randomUUID` is missing on non-secure origins (see the comment in `chat.tsx`). A small `newUuid()` in `apps/web/src/lib/` builds a v4 UUID from `crypto.getRandomValues`, setting the version and variant bits so `z.uuid()` accepts it. Its test checks exactly that. No new dependency.
- **`handle` signature:** `handle(conversationId, clientMessageId, rawMessage, signal)`. The controller passes `body.clientMessageId`.
- **Is this high-risk?** No high-risk area changes. Redaction, consent, audit, retention, guardrails and prompts stay as they are. It does touch the chat pipeline that guardrails run in, and the stored-message schema, so tests come first and AC 5 has its own test showing the classifier runs on a retry. Deletion still cascades through the `messages` FK, so the new column needs no change there.

## Out of scope

- **New conversation, failure before `meta`.** The client has no `conversationId` yet, so the retry creates a second conversation. The bug as filed is about failures after `meta`. Follow-up issue.
- **Retry after the assistant reply was stored.** This happens only when the stream drops after `finish` and before the client reads `done`. A retry then stores a second assistant reply. Messages have no user-to-assistant link, so there is nothing cheap to dedupe on. Follow-up issue.
- Cleaning up duplicate rows that already exist.

## Open questions

- Should the two out-of-scope cases become follow-up issues? Recommended: yes, file both.
