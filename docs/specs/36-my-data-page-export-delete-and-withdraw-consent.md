# Spec: My data page: export, delete and withdraw consent

## Objective

The privacy notice (#34) tells patients they can export their data, delete it or withdraw consent, but today the only way is to email `privacy@hush.example`. This ticket adds a self-serve `/my-data` page with those three actions. The server side is later: the data export and deletion endpoints are #47, withdrawal-triggers-deletion is #42, consent endpoints and identity are #41. As in #32, #34 and #35, this ticket is **web plus the shared zod contract only**: it defines the contract #42 and #47 implement and builds the web against it with a mocked `fetch`.

**Acceptance criteria (from issue #36):**

- [ ] Download my conversations
- [ ] Delete all my data
- [ ] Withdraw consent (triggers deletion)

**What exists today (checked in the code):**

| Piece                              | State                                                                                                                                                                                                                                                                               |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| User data in the DB (`schema.ts`)  | `users` (`id`, `audit_subject_id`, `created_at`, nothing else). `conversations`, `consents` cascade from `users`; `messages` cascade from `conversations` (`role`, `content`, `citations` `{chunkId, documentId, source}[]`, `guardrail_decision`, `prompt_version`, `created_at`). |
| `audit_logs`, `deletion_requests`  | `audit_logs` has no FKs (nothing cascades into it) and only stores `audit_subject_id`, which is unlinkable once the `users` row is gone (#14). `deletion_requests.user_id` is `ON DELETE SET NULL`. Nothing writes either table yet.                                                |
| API                                | No consent, export or delete endpoint. `ChatModule` unmounted. No identity: #34 decided #41 uses an httpOnly cookie through the same-origin `/api/*` rewrite.                                                                                                                       |
| Web                                | `lib/consent-client.ts` (`getConsent`, `grantConsent`: never throw, validate with shared schemas, `{ ok } \| { ok: false }`). `ConsentGate` on `/chat` fails closed (any non-current-consent result shows the consent screen). `/` has no links.                                    |
| Privacy notice (`notice-body.tsx`) | v1 says rights are exercised "by contacting privacy@hush.example (a self-serve page is coming)". Text is pinned by a hash test; changing it means bumping `PRIVACY_NOTICE_VERSION`, which forces everyone to re-consent. See Open questions.                                        |
| Web test tooling                   | Vitest, `renderToStaticMarkup` tests and jsdom + Testing Library tests with `fetch` stubbed. No new dependency needed.                                                                                                                                                              |

## Decisions

- **Split: web + shared contract here, API in #42 / #47.** No API, DB or migration change. Everything below marked "server" is a requirement for those tickets, recorded so they implement this contract.
- **Shared contract** (`packages/shared/src/schemas/my-data.ts`, exported from the index). Timestamps are `z.iso.datetime({ offset: true })` as in `consent.ts`.
  - `myDataExportSchema = z.strictObject({ exportedAt, consents: exportedConsent[], conversations: exportedConversation[] })`
  - `exportedConsentSchema = z.strictObject({ purpose: consentPurposeSchema, noticeVersion: z.string().min(1), grantedAt, withdrawnAt: datetime.nullable() })`
  - `exportedConversationSchema = z.strictObject({ id: z.uuid(), createdAt, messages: exportedMessage[] })`, messages oldest first.
  - `exportedMessageSchema = z.strictObject({ role: z.enum(['user', 'assistant']), content: z.string(), createdAt, citations: z.array(z.strictObject({ source: z.string() })) })`. Content is the stored plaintext (decrypted by the repository, #45). Internal ids (`users.id`, `audit_subject_id`, chunk/document ids), `guardrail_decision` and `prompt_version` are not exported.
  - `deletionReceiptSchema = z.strictObject({ requestedAt })`.
  - Endpoints (server):

    | Endpoint          | Ticket | Success                     | Server behaviour                                                                                                               |
    | ----------------- | ------ | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
    | `GET /me/data`    | #47    | 200 `myDataExportSchema`    | The caller's own data only. 401 without identity.                                                                              |
    | `DELETE /me`      | #47    | 202 `deletionReceiptSchema` | Creates a deletion request; deletes the `users` row (cascading conversations, messages, consents); clears the identity cookie. |
    | `DELETE /consent` | #42    | 202 `deletionReceiptSchema` | Sets `withdrawn_at` on the active `chat` consent, then the same deletion as `DELETE /me`. 404 if no active consent.            |

  - `GET /consent` must return 404 (no record) once consent is withdrawn, since the web treats any returned record as active (#41/#42 implement it).

    202 covers both a synchronous delete and a job (#42 says "deletion job"). `audit_logs` rows are **never deleted** (rule 4): the server appends a no-PII entry for the request, and existing rows stay, unlinkable once `users` is gone (#14 design).
- **Page `/my-data`.** Server `page.tsx` (metadata `My data · Hush`, `<h1>My data</h1>`) renders a `'use client'` `MyData` component. Not behind `ConsentGate`: a patient must reach their data rights whatever their consent state. Three sections, each a heading, one sentence and one button:
  - **Download my conversations.** Click: `GET /api/me/data`, validate with `myDataExportSchema`, save as `hush-my-data-YYYY-MM-DD.json` (pretty-printed) via a `Blob` object URL and a temporary `<a download>`, then revoke the URL. Button disabled with "Preparing download..." while in flight. JSON only.
  - **Delete all my data.** Destructive, so two steps: the button reveals an inline confirmation ("This permanently deletes your conversations and consent record. It cannot be undone.") with "Yes, delete everything" and "Cancel"; focus moves to the confirm button, Cancel returns focus to the original button. Confirm: `DELETE /api/me`.
  - **Withdraw consent.** On mount the page calls the existing `getConsent`. With an active (non-withdrawn) record it shows "You agreed to privacy notice {version} on {date}" and a "Withdraw consent" button with the same two-step confirmation ("Withdrawing consent also deletes all your data. It cannot be undone."); confirm: `DELETE /api/consent`. Without a record (404, 401, error) it shows "You have not given consent." and no button. While loading, "Checking..." only.
  - **After delete or withdraw succeeds** (2xx with a valid receipt): the three sections are replaced by a `role="status"` message "Your data is being deleted. You will need to agree to the privacy notice again to use the chat." with a link to `/`. No auto-redirect, so the patient sees the confirmation. Next visit to `/chat` shows the consent screen, because `GET /consent` then returns 401/404 and `ConsentGate` fails closed; no web change needed for that.
  - **Errors** (any non-2xx, network, abort, invalid body): fixed copy in a `role="alert"` next to the action ("We couldn't download your data." / "We couldn't delete your data." / "We couldn't withdraw your consent."), "Please try again." The button works again; the page stays as it was. No auto-retry. Only one action can be in flight at a time (other buttons disabled).
- **Client** `apps/web/src/lib/my-data-client.ts`: `exportMyData(signal)`, `deleteMyData(signal)`, `withdrawConsent(signal)`, shaped like `consent-client.ts` (relative `/api/...` URLs, never throw, validate with the shared schema, `{ ok: true, ... } | { ok: false }`). Abort on unmount, silent. The file-save step is a small helper in the component, not the client.
- **Links:** "My data" link on `/` and on the `/chat` page outside `ConsentGate` (so it shows whether or not the patient has consented). This resolves #34 open question 5 for `/`. The privacy notice text is not changed (see Open questions).
- **No PII client-side.** Exported data lives only in the `Blob` until downloaded; nothing goes to `console`, `localStorage` or JS-set cookies; error copy never includes response content.

**Out of scope:** any API, DB or migration change (#41, #42, #47); the deletion job and audit entries (#42, #43); retention (#46); identity and cookie clearing (#41, #47); export formats other than JSON; a typed "DELETE" confirmation; changing the privacy notice text or version; a site-wide nav (#37); e2e tests (#59).

## Risk

**High-risk under CLAUDE.md (consent, retention).** The UI cannot delete anything itself; the guarantees (data actually removed, audit rows kept and unlinkable, consent withdrawn server-side) are proven in #42 and #47 with integration tests. The UI risks are: a destructive action without confirmation, a success message shown when the server did not accept the request, or exported data leaking into logs or storage. Tests are written first; the PR description calls out the consent/retention area, that the endpoints do not exist yet (no real end-to-end run), and the contract #42/#47 must implement.

## Design

### Files

| File                                                              | Change                                                     |
| ----------------------------------------------------------------- | ---------------------------------------------------------- |
| `packages/shared/src/schemas/my-data.ts` (new) + test, `index.ts` | Schemas above.                                             |
| `apps/web/src/lib/my-data-client.ts` (new) + test                 | `exportMyData`, `deleteMyData`, `withdrawConsent`.         |
| `apps/web/src/app/my-data/page.tsx` (new) + test                  | Server page, metadata, renders `MyData`.                   |
| `apps/web/src/app/my-data/my-data.tsx` (new) + DOM test           | `'use client'` component: sections, confirmations, states. |
| `apps/web/src/app/page.tsx`, `chat/page.tsx` + tests              | "My data" link.                                            |

No new dependency, env var, migration or API change.

### Code style

```ts
export const deleteMyData = (signal: AbortSignal): Promise<DeletionResult> =>
  receipt(fetch('/api/me', { method: 'DELETE', signal }));

// Any failure (HTTP, network, abort, bad body) is { ok: false }.
const receipt = async (res: Promise<Response>): Promise<DeletionResult> => {
  try {
    const r = await res;
    if (!r.ok) return { ok: false };
    const body = deletionReceiptSchema.safeParse(await r.json());
    return body.success ? { ok: true, receipt: body.data } : { ok: false };
  } catch {
    return { ok: false };
  }
};
```

## Commands

```bash
pnpm --filter @hush/shared build                       # after editing the shared schema
pnpm --filter @hush/web exec vitest run src/app/my-data
pnpm --filter @hush/web exec vitest run src/lib/my-data-client.test.ts
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy

Tests first. `fetch` stubbed with `vi.stubGlobal`; DOM tests use `// @vitest-environment jsdom` and `cleanup()`; `URL.createObjectURL` / `revokeObjectURL` stubbed.

- **`my-data.test.ts` (shared):** export accepts a full example and an empty one (no consents, no conversations); rejects extra keys (e.g. `userId`, `auditSubjectId`), a bad role, a bad date, a non-uuid conversation id; `withdrawnAt` accepts `null`. Receipt accepts `{ requestedAt }`, rejects extra keys and a bad date.
- **`my-data-client.test.ts`:** each function uses the right method and URL (`GET /api/me/data`, `DELETE /api/me`, `DELETE /api/consent`) and passes the signal; valid 200/202 gives `ok: true` with the parsed body; 401, 404, 500, invalid body, `fetch` rejection give `{ ok: false }`.
- **`my-data-dom.test.tsx` (jsdom):**
  - Download (box 1): click sends one GET, button disabled while pending, success creates an object URL from a JSON blob, clicks an anchor with a `hush-my-data-YYYY-MM-DD.json` filename, then revokes the URL; failure shows the download error and re-enables the button; an invalid body is a failure (no file).
  - Delete (box 2): first click sends no request and shows the confirmation with focus on the confirm button; Cancel hides it, sends nothing, returns focus; confirm sends one `DELETE /api/me`; 202 replaces the page with the status message and a link to `/`; failure shows the delete error and keeps the sections.
  - Withdraw (box 3): with a current consent shows version and date and the button; with `getConsent` failing shows "You have not given consent." and no button; confirm flow as for delete, sending one `DELETE /api/consent`; success shows the same status message.
  - While any action is pending, the other action buttons are disabled; unmount mid-request aborts with no error shown.
  - Privacy: a `console` spy sees no calls and `localStorage` sees no writes across the failure and download tests.
- **`my-data/page.test.tsx`:** renders the heading and is not wrapped in the consent gate (sections' headings present in static markup).
- **`page.test.tsx`, `chat/page.test.tsx`:** each contains a link to `/my-data`; the chat page still renders no `<textarea>` before consent.

## Boundaries

- Always: tests first; confirm before delete and withdraw; validate every response with the shared schemas; fixed error copy; relative `/api/...` URLs; show success only on a valid receipt; read the Next 16 docs in `apps/web/node_modules/next/dist/docs/` before writing Next code.
- Ask first: any API, DB or migration change; changing the contract after #42/#47 start; changing the privacy notice text or version; adding a dependency.
- Never: delete or hide data client-side and call it deletion; any path that deletes or edits `audit_logs`; put exported data in logs, storage or error messages; put the page behind `ConsentGate`; include internal ids in the export contract.

## Success criteria

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build` pass.
- Every case in the testing strategy has a test.
- `/my-data` downloads a JSON export validated by `myDataExportSchema`; delete and withdraw each need a confirmation step and show the status message only after a valid 202 receipt.
- `/` and `/chat` link to `/my-data`.
- No new dependency, env var, migration or API change.
- The PR notes: high-risk (consent, retention), endpoints land in #42/#47, no real end-to-end run, and audit rows are kept (rule 4).

## Open questions

None. Resolved (user):

1. **Delete vs withdraw:** keep both buttons (`DELETE /me`, `DELETE /consent`); the server records separate audit reasons.
2. **Deletion timing:** queued. 202 with `{ requestedAt }`; copy says "is being deleted".
3. **Privacy notice:** v1 text unchanged until #46 sets retention.
4. **Audit events:** not in the export.
5. **Export contents:** excludes guardrail decisions and prompt versions.
