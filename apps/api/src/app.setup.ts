import { ConfigService } from '@nestjs/config';
import fastifyCookie from '@fastify/cookie';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { Env } from './config/env.js';

/** Shared by main.ts and tests so tests run the real plugins. */
export async function configureApp(app: NestFastifyApplication): Promise<void> {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  await app.register(fastifyCookie, { secret: config.get('COOKIE_SECRET', { infer: true }) });
}

/** trustProxy is read when Fastify is constructed, so main.ts and tests build the adapter here from validated env. */
export const createFastifyAdapter = (env: Pick<Env, 'TRUST_PROXY'>) =>
  new FastifyAdapter({ trustProxy: env.TRUST_PROXY ?? false });
