import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import type { FastifyRequest } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../app.setup.js';
import { validateEnv } from '../config/env.js';
import { IdentityGuard } from './identity.guard.js';
import { signedUserCookie } from './testing/signed-cookie.js';

const ID = '3f2b8c1e-5a4d-4e6f-9b7a-1c2d3e4f5a6b';

@Controller('whoami')
@UseGuards(IdentityGuard)
class WhoAmIController {
  @Get()
  get(@Req() req: FastifyRequest) {
    return { userId: req.userId ?? null };
  }
}

describe('IdentityGuard', () => {
  let app: NestFastifyApplication;
  const secret = validateEnv(process.env).COOKIE_SECRET;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })],
      controllers: [WhoAmIController],
      providers: [IdentityGuard],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(() => app.close());

  const whoami = async (headers: Record<string, string>) => {
    const res = await app
      .getHttpAdapter()
      .getInstance()
      .inject({ method: 'GET', url: '/whoami', headers });
    return { status: res.statusCode, userId: res.json<{ userId: string | null }>().userId };
  };

  it('sets userId from a validly signed cookie', async () => {
    expect(await whoami({ cookie: signedUserCookie(ID, secret) })).toEqual({
      status: 200,
      userId: ID,
    });
  });

  it('leaves userId undefined for an unsigned cookie', async () => {
    expect(await whoami({ cookie: `hush_uid=${ID}` })).toEqual({ status: 200, userId: null });
  });

  it('leaves userId undefined for a tampered signature', async () => {
    const tampered = signedUserCookie(ID, secret).slice(0, -2) + 'xx';
    expect(await whoami({ cookie: tampered })).toEqual({ status: 200, userId: null });
  });

  it('leaves userId undefined for a cookie signed with another secret', async () => {
    const other = signedUserCookie(ID, 'another-secret-another-secret-another');
    expect(await whoami({ cookie: other })).toEqual({ status: 200, userId: null });
  });

  it('leaves userId undefined for a correctly signed non-uuid value', async () => {
    expect(await whoami({ cookie: signedUserCookie('not-a-uuid', secret) })).toEqual({
      status: 200,
      userId: null,
    });
  });

  it('leaves userId undefined without a cookie, and never rejects', async () => {
    expect(await whoami({})).toEqual({ status: 200, userId: null });
  });

  it.each(['x-test-user', 'x-forwarded-user', 'x-user-id'])('ignores the %s header', async (h) => {
    expect(await whoami({ [h]: ID })).toEqual({ status: 200, userId: null });
  });
});
