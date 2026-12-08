import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { Env } from './config/env.js';

const app = await NestFactory.create<NestFastifyApplication>(AppModule, new FastifyAdapter());
const config = app.get<ConfigService<Env, true>>(ConfigService);
await configureApp(app);
app.enableShutdownHooks();
await app.listen(config.get('PORT', { infer: true }), 'localhost');
