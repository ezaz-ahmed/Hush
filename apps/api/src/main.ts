import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { configureApp, createFastifyAdapter } from './app.setup.js';
import { validateEnv, type Env } from './config/env.js';

// trustProxy is read at Fastify construction, before ConfigService exists: load .env and validate here.
// A validation failure exits through ConfigModule.forRoot's unhandled rejection: envVariablesLoaded never resolves then.
await ConfigModule.envVariablesLoaded;
const app = await NestFactory.create<NestFastifyApplication>(
  AppModule,
  createFastifyAdapter(validateEnv(process.env)),
);
const config = app.get<ConfigService<Env, true>>(ConfigService);
await configureApp(app);
app.enableShutdownHooks();
await app.listen(config.get('PORT', { infer: true }), 'localhost');
