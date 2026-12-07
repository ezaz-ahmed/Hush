import { Controller, Get, UseGuards } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureApp } from '../app.setup.js';
import { validateEnv } from '../config/env.js';
import { IdentityGuard } from './identity.guard.js';
import { signedUserCookie } from './testing/signed-cookie.js';
import { UserId } from './user-id.decorator.js';

const USER_ID = '7b1f4c2e-5d3a-4e8b-9c1d-2a6f8e0b4d37';

@Controller('whoami')
class WhoAmIController {
  @Get()
  whoami(@UserId() userId: string) {
    return { userId };
  }
}

@Controller('guarded')
@UseGuards(IdentityGuard)
class GuardedController {
  @Get()
  whoami(@UserId() userId: string) {
    return { userId };
  }
}

describe('@UserId', () => {
  let app: NestFastifyApplication;
  const secret = validateEnv(process.env).COOKIE_SECRET;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv })],
      controllers: [WhoAmIController, GuardedController],
      providers: [IdentityGuard],
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter());
    await configureApp(app);
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(() => app.close());

  it('returns the id the identity guard set from a signed cookie', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/guarded',
      headers: { cookie: signedUserCookie(USER_ID, secret) },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ userId: USER_ID });
  });

  it('is 401 when no guard set a user id', async () => {
    const res = await app.inject({ method: 'GET', url: '/whoami' });
    expect(res.statusCode).toBe(401);
  });

  it('is 401 when the guard-set id is invalid (non-uuid signed value)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/guarded',
      headers: { cookie: signedUserCookie('not-a-uuid', secret) },
    });
    expect(res.statusCode).toBe(401);
  });

  it('is 401 when the cookie is missing', async () => {
    const res = await app.inject({ method: 'GET', url: '/guarded' });
    expect(res.statusCode).toBe(401);
  });
});
