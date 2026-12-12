import 'reflect-metadata';
import { Controller, Get, UseGuards } from '@nestjs/common';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import { afterEach, describe, expect, it } from 'vitest';
import { createFastifyAdapter } from './app.setup.js';
import { JsonThrottlerGuard } from './common/json-throttler.guard.js';

@Controller()
class PingController {
  @Get('ping')
  @UseGuards(JsonThrottlerGuard)
  ping(): { ok: true } {
    return { ok: true };
  }
}

let app: NestFastifyApplication;

const build = async (TRUST_PROXY?: string) => {
  const moduleRef = await Test.createTestingModule({
    imports: [ThrottlerModule.forRoot([{ name: 'ip', limit: 1, ttl: 60_000, setHeaders: false }])],
    controllers: [PingController],
  }).compile();
  app = moduleRef.createNestApplication<NestFastifyApplication>(
    createFastifyAdapter(TRUST_PROXY === undefined ? {} : { TRUST_PROXY }),
  );
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
};

const ping = async (remoteAddress: string, xff: string) =>
  (
    await app.inject({
      url: '/ping',
      remoteAddress,
      headers: { 'x-forwarded-for': xff },
    })
  ).statusCode;

afterEach(() => app.close());

describe('per-IP bucket with TRUST_PROXY', () => {
  it('buckets by x-forwarded-for when the peer is a trusted proxy, ignoring spoofed left entries', async () => {
    await build('127.0.0.1');
    expect(await ping('127.0.0.1', '203.0.113.1')).toBe(200);
    expect(await ping('127.0.0.1', '203.0.113.1')).toBe(429);
    expect(await ping('127.0.0.1', '203.0.113.2')).toBe(200);
    expect(await ping('127.0.0.1', '198.51.100.9, 203.0.113.1')).toBe(429);
  });

  it('honours x-forwarded-for from ::1 with the recommended value', async () => {
    await build('127.0.0.1,::1');
    expect(await ping('::1', '203.0.113.1')).toBe(200);
    expect(await ping('::1', '203.0.113.2')).toBe(200);
    expect(await ping('::1', '203.0.113.1')).toBe(429);
  });

  it('buckets by socket address when the peer is not a trusted proxy', async () => {
    await build('127.0.0.1');
    expect(await ping('192.0.2.50', '203.0.113.1')).toBe(200);
    expect(await ping('192.0.2.50', '203.0.113.2')).toBe(429);
  });

  it('ignores x-forwarded-for when unset', async () => {
    await build();
    expect(await ping('127.0.0.1', '203.0.113.1')).toBe(200);
    expect(await ping('127.0.0.1', '203.0.113.2')).toBe(429);
  });
});
