import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import type { Env } from '../config/env.js';
import { DatabaseModule } from '../database/database.module.js';
import { consentThrottlers } from './consent-throttler.js';
import { ConsentController } from './consent.controller.js';
import { ConsentGuard } from './consent.guard.js';
import { ConsentRepository } from './consent.repository.js';
import { ConsentService } from './consent.service.js';
import { CONSENT_READER } from './consent.tokens.js';

@Module({
  imports: [
    DatabaseModule,
    // shortcut: in-memory counters per process, see ChatModule; move to a shared store for >1 instance.
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) =>
        consentThrottlers(config.getOrThrow('CONSENT_RATE_LIMIT_PER_IP', { infer: true })),
    }),
  ],
  controllers: [ConsentController],
  providers: [
    ConsentRepository,
    { provide: CONSENT_READER, useExisting: ConsentRepository },
    ConsentService,
    ConsentGuard,
  ],
  exports: [CONSENT_READER, ConsentGuard],
})
export class ConsentModule {}
