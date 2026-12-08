import { unsign } from '@fastify/cookie';
import { Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PRIVACY_NOTICE_VERSION,
  consentRecordSchema,
  rateLimitErrorSchema,
  validationErrorSchema,
} from '@hush/shared';
import { configureApp } from '../app.setup.js';
import { DB, type Db } from '../database/database.module.js';
import * as schema from '../database/schema.js';
import { consents, users } from '../database/schema.js';
import { startTestDb, type TestDb } from '../database/testing/test-db.js';
import { USER_COOKIE } from '../identity/identity.js';
import { signedUserCookie } from '../identity/testing/signed-cookie.js';
import { ConsentModule } from './consent.module.js';

const SECRET = 'test-cookie-secret-at-least-32-characters-long';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

describe('consent endpoints (real Postgres, real Fastify, real signed cookies)', () => {
  let testDb: TestDb;
  let app: NestFastifyApplication;
  let perIpLimit = 1000;

  const get = (cookie?: string) =>
    app.inject({ method: 'GET', url: '/consent', headers: cookie ? { cookie } : {} });
  const post = (body: unknown, cookie?: string) =>
    app.inject({
      method: 'POST',
      url: '/consent',
      headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
      payload: JSON.stringify(body),
    });
  const grantBody = { purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION };

  /** The raw Set-Cookie header for hush_uid and the user id it signs. */
  const issuedCookie = (res: { headers: Record<string, unknown> }) => {
    const header = [res.headers['set-cookie']]
      .flat()
      .find((c) => String(c).startsWith(USER_COOKIE));
    const raw = String(header).split(';')[0]?.split('=')[1] ?? '';
    const unsigned = unsign(decodeURIComponent(raw), SECRET);
    return {
      header: String(header),
      cookie: `${USER_COOKIE}=${raw}`,
      userId: unsigned.valid ? unsigned.value : undefined,
    };
  };
  const counts = async () => ({
    users: (await testDb.db.select().from(users)).length,
    consents: (await testDb.db.select().from(consents)).length,
  });

  beforeAll(async () => {
    testDb = await startTestDb();
  });
  afterAll(async () => {
    await testDb?.stop();
  });
  beforeEach(async () => {
    perIpLimit = 1000;
    await testDb.db.delete(users); // consents cascade
    await boot();
  });
  const boot = async () => {
    // Own pool: DatabaseModule ends it on close, and testDb.stop() ends the shared one.
    const db: Db = drizzle({
      client: new Pool({ connectionString: testDb.db.$client.options.connectionString }),
      schema,
    });
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ COOKIE_SECRET: SECRET, CONSENT_RATE_LIMIT_PER_IP: perIpLimit })],
        }),
        ConsentModule,
      ],
    })
      .overrideProvider(DB)
      .useValue(db)
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  };
  afterEach(async () => {
    vi.restoreAllMocks();
    await app.close();
  });

  it('POST with no cookie: 201, record body, secure signed cookie, one user and one consent row', async () => {
    const res = await post(grantBody);
    expect(res.statusCode).toBe(201);
    const record = consentRecordSchema.parse(res.json());
    expect(record).toMatchObject({ purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION });
    const { header, userId } = issuedCookie(res);
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/Secure/i);
    expect(header).toMatch(/SameSite=Lax/i);
    expect(userId).toMatch(UUID_RE);
    expect(await counts()).toEqual({ users: 1, consents: 1 });
    const [row] = await testDb.db.select().from(consents);
    expect(row?.userId).toBe(userId);
  });

  it('GET with the issued cookie returns the same record; no cookie is 401', async () => {
    const created = await post(grantBody);
    const { cookie } = issuedCookie(created);
    const res = await get(cookie);
    expect(res.statusCode).toBe(200);
    expect(consentRecordSchema.parse(res.json())).toEqual(
      consentRecordSchema.parse(created.json()),
    );
    expect((await get()).statusCode).toBe(401);
  });

  it('forged cookies (other user id, bad signature, unsigned) are 401', async () => {
    const created = await post(grantBody);
    const { userId } = issuedCookie(created);
    const other = await testDb.db.insert(users).values({}).returning();
    expect(
      (await get(signedUserCookie(other[0]?.id ?? '', 'wrong-secret-wrong-secret-wrong-secret')))
        .statusCode,
    ).toBe(401);
    expect((await get(`${USER_COOKIE}=${userId}`)).statusCode).toBe(401);
    expect((await get(`${USER_COOKIE}=${userId}.tampered`)).statusCode).toBe(401);
  });

  it('GET is 404 for a signed user with no consent, and once the latest row is withdrawn', async () => {
    const [u] = await testDb.db.insert(users).values({}).returning();
    const cookie = signedUserCookie(u?.id ?? '', SECRET);
    expect((await get(cookie)).statusCode).toBe(404);
    await post(grantBody, cookie);
    expect((await get(cookie)).statusCode).toBe(200);
    await testDb.db
      .update(consents)
      .set({ withdrawnAt: new Date() })
      .where(eq(consents.userId, u?.id ?? ''));
    expect((await get(cookie)).statusCode).toBe(404);
  });

  it('GET is 404 when the latest row is withdrawn even though an older row is valid', async () => {
    const [u] = await testDb.db.insert(users).values({}).returning();
    const userId = u?.id ?? '';
    const base = { userId, purpose: 'chat', noticeVersion: PRIVACY_NOTICE_VERSION } as const;
    await testDb.db.insert(consents).values([
      { ...base, grantedAt: new Date(Date.now() - 86_400_000) },
      { ...base, grantedAt: new Date(), withdrawnAt: new Date() },
    ]);
    expect((await get(signedUserCookie(userId, SECRET))).statusCode).toBe(404);
  });

  it('CSRF guard: a text/plain POST with a JSON-looking body is a 4xx, writes nothing, sets no cookie', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/consent',
      headers: { 'content-type': 'text/plain' },
      payload: JSON.stringify(grantBody),
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await counts()).toEqual({ users: 0, consents: 0 });
  });

  it.each([
    ['stale version', { purpose: 'chat', noticeVersion: 'v0' }],
    ['unknown purpose', { purpose: 'other', noticeVersion: PRIVACY_NOTICE_VERSION }],
    ['extra key', { ...grantBody, userId: '00000000-0000-4000-8000-000000000000' }],
    ['missing version', { purpose: 'chat' }],
    ['not an object', 'chat'],
  ])('POST with %s is a 400 validation body and writes nothing', async (_name, body) => {
    const res = await post(body);
    expect(res.statusCode).toBe(400);
    validationErrorSchema.parse(res.json());
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(await counts()).toEqual({ users: 0, consents: 0 });
  });

  it('stale version 400 points at noticeVersion', async () => {
    const res = await post({ purpose: 'chat', noticeVersion: 'v0' });
    expect(validationErrorSchema.parse(res.json()).message).toContainEqual(
      expect.objectContaining({ path: ['noticeVersion'] }),
    );
  });

  it('a cookie for a deleted user gets a fresh user and cookie; the old id is never reused', async () => {
    const first = await post(grantBody);
    const old = issuedCookie(first);
    await testDb.db.delete(users).where(eq(users.id, old.userId ?? ''));
    expect([401, 404]).toContain((await get(old.cookie)).statusCode);

    const res = await post(grantBody, old.cookie);
    expect(res.statusCode).toBe(201);
    const fresh = issuedCookie(res);
    expect(fresh.userId).toMatch(UUID_RE);
    expect(fresh.userId).not.toBe(old.userId);
    expect(
      await testDb.db
        .select()
        .from(users)
        .where(eq(users.id, old.userId ?? '')),
    ).toEqual([]);
    expect(await counts()).toEqual({ users: 1, consents: 1 });
    expect((await get(fresh.cookie)).statusCode).toBe(200);
  });

  it('an existing user re-granting keeps their id, sets no new user, and adds a row', async () => {
    const first = issuedCookie(await post(grantBody));
    const res = await post(grantBody, first.cookie);
    expect(res.headers['set-cookie']).toBeUndefined();
    expect(res.statusCode).toBe(201);
    expect(await counts()).toEqual({ users: 1, consents: 2 });
  });

  it("user A's cookie never reads user B's consent", async () => {
    const a = issuedCookie(await post(grantBody));
    const [b] = await testDb.db.insert(users).values({}).returning();
    await testDb.db
      .insert(consents)
      .values({ userId: b?.id ?? '', purpose: 'chat', noticeVersion: 'v0' });
    const resA = consentRecordSchema.parse((await get(a.cookie)).json());
    expect(resA.noticeVersion).toBe(PRIVACY_NOTICE_VERSION);
    const resB = consentRecordSchema.parse(
      (await get(signedUserCookie(b?.id ?? '', SECRET))).json(),
    );
    expect(resB.noticeVersion).toBe('v0');
  });

  it('re-consent: an older notice version is returned as-is, and POST of the current version supersedes it', async () => {
    const [u] = await testDb.db.insert(users).values({}).returning();
    const cookie = signedUserCookie(u?.id ?? '', SECRET);
    await testDb.db.insert(consents).values({
      userId: u?.id ?? '',
      purpose: 'chat',
      noticeVersion: 'v0',
      grantedAt: new Date(Date.now() - 86_400_000),
    });
    const before = await get(cookie);
    expect(before.statusCode).toBe(200);
    expect(consentRecordSchema.parse(before.json()).noticeVersion).toBe('v0');

    expect((await post(grantBody, cookie)).statusCode).toBe(201);
    const after = await get(cookie);
    expect(consentRecordSchema.parse(after.json()).noticeVersion).toBe(PRIVACY_NOTICE_VERSION);
    // History is rows: the old one is kept, not rewritten.
    const rows = await testDb.db
      .select()
      .from(consents)
      .where(and(eq(consents.userId, u?.id ?? ''), eq(consents.noticeVersion, 'v0')));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.withdrawnAt).toBeNull();
  });

  it('equal granted_at: the row with the highest id is the latest, regardless of insert order', async () => {
    const [u] = await testDb.db.insert(users).values({}).returning();
    const userId = u?.id ?? '';
    const at = new Date('2026-01-01T00:00:00Z');
    // Higher id inserted first, so physical order cannot explain the result.
    await testDb.db.insert(consents).values({
      id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
      userId,
      purpose: 'chat',
      noticeVersion: 'v0',
      grantedAt: at,
    });
    await testDb.db.insert(consents).values({
      id: '00000000-0000-4000-8000-000000000001',
      userId,
      purpose: 'chat',
      noticeVersion: PRIVACY_NOTICE_VERSION,
      grantedAt: at,
    });
    const res = await get(signedUserCookie(userId, SECRET));
    expect(consentRecordSchema.parse(res.json()).noticeVersion).toBe('v0');
  });

  it('logs neither the cookie value nor the user id', async () => {
    const spies = [
      vi.spyOn(Logger.prototype, 'log'),
      vi.spyOn(Logger.prototype, 'warn'),
      vi.spyOn(Logger.prototype, 'error'),
      vi.spyOn(Logger.prototype, 'debug'),
      vi.spyOn(Logger.prototype, 'verbose'),
    ];
    const issued = issuedCookie(await post(grantBody));
    await get(issued.cookie);
    await post({ purpose: 'chat', noticeVersion: 'v0' }, issued.cookie);
    await get(`${USER_COOKIE}=forged`);
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    expect(logged).not.toContain(issued.userId ?? 'unreachable');
    expect(logged).not.toContain(issued.cookie.split('=')[1] ?? 'unreachable');
  });

  it('POST /consent is limited per IP: request N+1 is a JSON 429 with Retry-After and creates no user', async () => {
    await app.close();
    perIpLimit = 2;
    await boot();
    for (let i = 0; i < perIpLimit; i++) expect((await post(grantBody)).statusCode).toBe(201);
    const before = await counts();
    const res = await post(grantBody);
    expect(res.statusCode).toBe(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThanOrEqual(1);
    expect(rateLimitErrorSchema.parse(res.json())).toMatchObject({ statusCode: 429 });
    expect(await counts()).toEqual(before);
  });
});
