# Spec: Consent records with notice versioning and API enforcement

## Objective

CLAUDE.md rule 3: consent is enforced in the API, not just the UI. The web already has a consent screen (#34) and a my-data page (#36) that call `GET`/`POST /api/consent`, but the API has no consent endpoints, no user identity and no consent guard. This ticket adds:

1. **Anonymous identity**: a signed httpOnly cookie holding `users.id`, created on first consent (#28 and #34 decided #41 owns this).
2. **`GET /consent` and `POST /consent`**, matching the contract #34 already put in `@hush/shared`.
3. **`ConsentGuard`** on `ChatController`: 401 without identity, 403 without valid `chat` consent for the current `PRIVACY_NOTICE_VERSION`.

**Acceptance criteria (from issue #41):**

- [ ] Endpoints to grant and read consent
- [ ] NestJS guard rejects chat requests without valid consent
- [ ] New notice version requires re-consent

Added, with reason:

- [ ] Identity cookie issued and read by the API. Reason: no identity exists and every earlier spec (#28, #34, #36) assigns it to #41; the guard and endpoints are meaningless without it.
- [ ] `POST /consent` is rate limited per IP (JSON 429 with `Retry-After`). Reason: every cookieless POST creates a `users` row (Decision 2).
- [ ] `TestUserGuard` (the `x-test-user` header stand-in) is deleted; tests use real signed cookies. Reason: a header that sets the user id must not survive next to the real mechanism.

**What exists today (checked in the code):**

| Piece                       | State                                                                                                                                                                                                                                                                                                                                         |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| DB (`0002`)                 | `users(id, audit_subject_id, created_at)`, `consents(id, user_id FK cascade, notice_version, purpose consent_purpose['chat'], granted_at default now(), withdrawn_at)`, index on `consents.user_id`, `audit_logs`. #14: a re-grant or new version is a **new row**; withdrawal sets `withdrawn_at`. Nothing reads or writes these tables yet. |
| `@hush/shared` `consent.ts` | `PRIVACY_NOTICE_VERSION = 'v1'`, `consentPurposeSchema = enum(['chat'])`, `grantConsentRequestSchema {purpose, noticeVersion: string}`, `consentRecordSchema {purpose, noticeVersion, grantedAt}`.                                                                                                                                            |
| `@hush/shared` `errors.ts`  | `validationErrorSchema` (400), `rateLimitErrorSchema` (429). Nothing for 401/403.                                                                                                                                                                                                                                                             |
| Web `consent-client.ts`     | `GET /api/consent` and `POST /api/consent` (body `{purpose:'chat', noticeVersion: PRIVACY_NOTICE_VERSION}`); any non-2xx or bad body is `{ok:false}`. Same-origin rewrite `/api/:path*` → API, so cookies flow.                                                                                                                               |
| Web `ConsentGate`           | Shows chat only if the returned record's `noticeVersion === PRIVACY_NOTICE_VERSION`; otherwise the consent screen.                                                                                                                                                                                                                            |
| Web my-data                 | Shows "You agreed to notice {version}" for any returned record. #36 requires `GET /consent` to return 404 once withdrawn.                                                                                                                                                                                                                     |
| Chat identity               | `@ChatUserId()` reads `request.chatUserId` (uuid, else 401), "set by an upstream identity guard (#41)". `ChatThrottlerGuard` keys its per-user limit on `chatUserId`. Tests install `TestUserGuard` (`x-test-user` header).                                                                                                                   |
| `ChatModule`                | Not imported into `AppModule`; `app.test.ts` asserts `POST /chat` is 404.                                                                                                                                                                                                                                                                     |
| Cookies                     | No `@fastify/cookie`, no cookie secret, no `app.register` of any plugin; `main.ts` builds the app directly.                                                                                                                                                                                                                                   |
| Audit                       | Table only. No audit service (#43).                                                                                                                                                                                                                                                                                                           |

**Out of scope:**

| Ticket     | Covers                                                                                                          |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| #42        | `DELETE /consent` (withdraw + deletion request + deletion job).                                                 |
| #43        | Audit service and append-only trigger; audit entries for consent grant (see Decision 1).                        |
| #47        | `GET /me/data`, `DELETE /me` (and clearing the cookie there).                                                   |
| #49 to #51 | Guardrails. **`ChatModule` stays unmounted**: rule 5 still unmet. Whichever of #49 to #51 lands last mounts it. |
| #56        | E2E consent flow.                                                                                               |
| #86        | Security hardening (helmet etc.; `POST /consent` rate limit is in #41, Decision 2).                             |
| #122       | Fastify `trustProxy`.                                                                                           |

Also out: web changes (the web already matches; handling 403 `consent_required` in the chat UI mid-session is a follow-up, see Decision 3), purposes other than `chat`, a migration.

## Design

### Identity (`apps/api/src/identity/`, new)

- Dependency: **`@fastify/cookie` 11.x** (Fastify org, released 2026-10). CLAUDE.md names it as the cookie plugin. Registered with `secret: COOKIE_SECRET` so cookies are HMAC-signed.
- New env `COOKIE_SECRET`: `z.string().min(32)`, **required** (ConsentModule is mounted, so the API cannot serve consent without it). Added to `.env.example` and to `vitest.config.ts` test env.
- `configureApp(app, config)` in `apps/api/src/app.setup.ts`: registers the cookie plugin. Called by `main.ts` and by every test that builds an app, so tests run the real plugin.
- Cookie `hush_uid` = signed `users.id`. Attributes: `HttpOnly`, `SameSite=Lax`, `Secure`, `Path=/`, `Max-Age` 1 year (`shortcut:` comment; #46 retention may shorten it). `Secure` is always on: Chrome and Firefox treat `http://localhost` as secure (Safari dev may need an override; note in PR).
- `IdentityGuard`: reads `hush_uid`, `unsignCookie`, validates with `userIdSchema` (uuid). Sets `request.userId` to the id, or `undefined` when absent/forged/malformed. **Never rejects and never trusts any other source.** It does not hit the DB.
- Move and rename (mechanical): `chat/chat-user.decorator.ts` → `identity/user-id.decorator.ts`; `chatUserId` → `userId`; `@ChatUserId()` → `@UserId()` (401 if not a uuid, unchanged). Reason: consent must not import from `chat/`; dependency points `chat → consent → identity`. `ChatThrottlerGuard` reads `userId`.
- `TestUserGuard` is deleted; `identity/testing/signed-cookie.ts` exports `signedUserCookie(userId, secret)` for tests.

### Consent (`apps/api/src/consent/`, new; `ConsentModule` imported into `AppModule`)

Valid consent, one pure function:

```ts
/** Valid = the user's latest `purpose` grant is not withdrawn and is for the current notice. */
export const isConsentValid = (latest: ConsentRow | undefined, currentVersion: string): boolean =>
  latest !== undefined && latest.withdrawnAt === null && latest.noticeVersion === currentVersion;
```

"Latest" = highest `granted_at`, ties broken by `id` (deterministic). `ConsentRepository.latest(userId, purpose)` is the only reader; `ConsentRepository.grant(...)` the only writer. An older-version row does not need withdrawing: a newer row supersedes it, and a stale latest row fails the version check.

**Endpoints** (controller thin, `IdentityGuard` on the controller, bodies validated with `ZodValidationPipe`):

| Method, path    | Request                                                                                                                      | Success                                                                                                                 | Errors                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /consent`  | cookie                                                                                                                       | 200 `consentRecordSchema` for the latest `chat` row if not withdrawn (any version; the web compares the version itself) | 401 no valid cookie; 404 no row, or latest is withdrawn                                  |
| `POST /consent` | cookie optional; body `grantConsentRequestSchema` narrowed server-side to `noticeVersion: z.literal(PRIVACY_NOTICE_VERSION)` | 201 `consentRecordSchema` of the new row; `Set-Cookie: hush_uid` when a user was created                                | 400 `validationErrorSchema` (bad body or stale version, issue `path: ['noticeVersion']`) |

`POST /consent`, in one transaction: if the cookie's user exists, use it; otherwise (no cookie, forged, or user deleted by #47) **insert a fresh `users` row** (never recreate a deleted id) and set the cookie. Then always insert a new `consents` row (#14: history as rows). Re-granting the same version is allowed and adds a row.

The shared `grantConsentRequestSchema` stays `z.string().min(1)`: the API owns which version is current, and `consentRecordSchema` must keep parsing old versions (export, my-data). The literal narrowing lives in `apps/api/src/consent/`.

**`ConsentGuard`** (in `consent/`, exported for `ChatModule`): no `request.userId` → 401 (Nest default body, as `@ChatUserId()` already returns). Otherwise `isConsentValid(await repo.latest(userId, 'chat'), PRIVACY_NOTICE_VERSION)` false → **403** `consentRequiredErrorSchema`. Required purpose: `chat` only.

`ChatController` guards, in order: `@UseGuards(IdentityGuard, ChatThrottlerGuard, ConsentGuard)`. Throttle before the DB lookup so floods without consent are still IP-limited.

### Shared contract additions (`packages/shared/src/schemas/errors.ts`)

```ts
/** The 403 body when a chat request has no valid consent for the current notice. */
export const consentRequiredErrorSchema = z.strictObject({
  statusCode: z.literal(403),
  error: z.literal('Forbidden'),
  code: z.literal('consent_required'),
});
```

No user id, version or timestamps in error bodies.

### Data model

No migration. The existing tables and `consents_user_id_idx` cover every query. No partial unique index: rows are history, validity is computed.

### Files touched

| File                                                                         | Change                                                                                                                                                                                                     |
| ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/package.json`                                                      | add `@fastify/cookie`                                                                                                                                                                                      |
| `apps/api/src/config/env.ts` (+ test), `.env.example`, `vitest.config.ts`    | `COOKIE_SECRET`                                                                                                                                                                                            |
| `apps/api/src/app.setup.ts` (new), `main.ts`, `app.module.ts`, `app.test.ts` | cookie plugin; mount `ConsentModule`; assert `GET /consent` 401 and `POST /chat` still 404                                                                                                                 |
| `apps/api/src/identity/*` (new)                                              | `IdentityGuard`, `@UserId()`, cookie name/options, `testing/signed-cookie.ts`                                                                                                                              |
| `apps/api/src/consent/*` (new)                                               | `ConsentModule`, controller, service, repository, `isConsentValid`, `ConsentGuard`                                                                                                                         |
| `apps/api/src/chat/*`                                                        | guards on controller; use `@UserId()`; throttler reads `userId`; delete `chat-user.decorator*`, `testing/test-user.guard.ts`; tests seed consent and send signed cookies; module comment gate = #49 to #51 |
| `packages/shared/src/schemas/errors.ts` (+ test)                             | `consentRequiredErrorSchema`                                                                                                                                                                               |
| `CLAUDE.md`                                                                  | "Built today": identity cookie, consent endpoints, guard; chat still unmounted until #49 to #51                                                                                                            |

## Commands

```bash
pnpm --filter @hush/shared build
pnpm --filter @hush/api exec vitest run --project unit src/consent
pnpm test:int                      # Testcontainers; needs Docker
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

## Testing strategy (tests first: high-risk)

**Unit (Vitest):**

- `isConsentValid`: undefined; withdrawn; stale version; current; current but withdrawn.
- `IdentityGuard`: valid signed cookie sets `userId`; unsigned, tampered signature, non-uuid value, missing cookie, and an `x-test-user`/`x-user-id` header all leave `userId` undefined; never throws.
- `ConsentGuard` (repo mocked): no user → 401; no row / withdrawn / stale → 403 body parses with `consentRequiredErrorSchema`; valid → passes.
- Shared: `consentRequiredErrorSchema` accepts the exact body, rejects extra keys.
- Env: `COOKIE_SECRET` missing or under 32 chars fails boot.

**Integration (Testcontainers, real Fastify app via `configureApp`, `inject`):**

- `POST /consent` with no cookie → 201, body parses as `consentRecordSchema`, `Set-Cookie` is `HttpOnly; Secure; SameSite=Lax`, one `users` and one `consents` row.
- Then `GET /consent` with that cookie → 200 same record. Without cookie → 401. Forged cookie (other uuid, bad signature) → 401.
- `POST` with `noticeVersion: 'v0'` → 400 validation body, no row written; `purpose: 'other'` or extra key → 400.
- Cookie for a deleted user → `POST` creates a **new** user id and resets the cookie; `GET` → 401/404, never another user's record.
- Latest row withdrawn (set directly in the DB) → `GET` 404.
- **Re-consent:** seed latest row `v0` (or the current version minus one) → `GET` returns it (web shows the screen), chat → 403; `POST` current version → chat passes the guard.
- **Privacy (guard blocks):** test-built app with `ChatModule` + recording `MockLlmProvider`/`FakeEmbeddingProvider`: chat with no cookie → 401, no consent → 403, withdrawn → 403, stale → 403; in every case **zero provider calls and zero rows in `conversations`/`messages`**. Valid consent → 200 stream (existing chat tests, now seeded with consent).
- User A's cookie never reads user B's consent.
- No log line contains the cookie value or user id from these endpoints (spy on Logger, as #40 does).

## Non-negotiables touched

- **Rule 3 (consent, high-risk):** this ticket is the enforcement. PR description calls it out and states chat is still unmounted.
- **Rule 2:** consent endpoints log nothing user-identifying; error bodies carry no ids.
- **Rule 4:** no audit writes here (#43), so nothing can update/delete `audit_logs`.
- **Rule 8:** `COOKIE_SECRET` from env, zod-validated, in `.env.example` with a placeholder only.

## Boundaries

- Always: tests first; one reader/writer for consents (repository); identity only from the signed cookie; fail closed (any doubt → 401/403).
- Ask first: mounting `ChatModule`; any migration; changing the shared consent contract the web already uses; any dependency beyond `@fastify/cookie`; writing to `audit_logs` before #43.
- Never: accept a user id from a header, body or query; recreate a deleted user's id; let a stale-version or withdrawn consent pass the guard.

## Decisions

(Resolved from the open questions by the user.)

1. **Audit entry on consent grant:** deferred to #43. No audit write in #41.
2. **Abuse of `POST /consent`:** per-IP rate limit in #41 using the installed `@nestjs/throttler`, following the `chatThrottlers` pattern in `apps/api/src/chat/` (JSON 429 `rateLimitErrorSchema` body with `Retry-After`, in-memory counters). New env `CONSENT_RATE_LIMIT_PER_IP` (default 10 per minute), in `.env.example`. #86 no longer owns this.
3. **403 `consent_required` in the chat UI:** out of scope, follow-up ticket. The web stays untouched.
4. **Cookie `hush_uid` lifetime:** 1 year until retention ticket #46 revisits it.

Added acceptance criterion: `POST /consent` is rate limited per IP and returns a JSON 429 with `Retry-After` when exceeded (test: N+1 POSTs from one IP, the last is 429 and creates no `users` row).
