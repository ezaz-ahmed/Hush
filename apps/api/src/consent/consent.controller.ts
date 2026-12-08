import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  NotFoundException,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { z } from 'zod';
import type { ConsentRecord, DeletionReceipt } from '@hush/shared';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { JsonThrottlerGuard } from '../common/json-throttler.guard.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { IdentityGuard } from '../identity/identity.guard.js';
import { USER_COOKIE, USER_COOKIE_OPTIONS } from '../identity/identity.js';
import { UserId } from '../identity/user-id.decorator.js';
import { ConsentRepository } from './consent.repository.js';
import { currentGrantSchema } from './consent.schemas.js';
import { ConsentService } from './consent.service.js';

@Controller('consent')
@UseGuards(IdentityGuard)
export class ConsentController {
  constructor(
    private readonly service: ConsentService,
    private readonly repo: ConsentRepository,
  ) {}

  /** 401 without a valid signed cookie; 404 when never granted or withdrawn. */
  @Get()
  async get(@UserId() userId: string): Promise<ConsentRecord> {
    const row = await this.repo.latest(userId, 'chat');
    if (!row || row.withdrawnAt) throw new NotFoundException();
    return {
      purpose: row.purpose,
      noticeVersion: row.noticeVersion,
      grantedAt: row.grantedAt.toISOString(),
    };
  }

  // Throttle before the service can create a user; the guard's 429 body/Retry-After is shared with chat.
  @Post()
  @UseGuards(JsonThrottlerGuard)
  async grant(
    @Req() req: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
    @Body(new ZodValidationPipe(currentGrantSchema)) body: z.infer<typeof currentGrantSchema>,
  ): Promise<ConsentRecord> {
    const { record, userId } = await this.service.grant(req.userId, body.purpose);
    // Only a newly created user needs a cookie; an existing one already has it.
    if (userId !== req.userId) reply.setCookie(USER_COOKIE, userId, USER_COOKIE_OPTIONS);
    return record;
  }

  /** Withdraw consent and delete the user's data. 404 clears a stale cookie when the user row is gone. */
  @Delete()
  @HttpCode(202)
  async withdraw(
    @UserId() userId: string,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<DeletionReceipt> {
    const result = await this.service.withdraw(userId);
    if (result === 'no-consent') throw new NotFoundException();
    reply.clearCookie(USER_COOKIE, { path: '/' });
    if (result === 'no-user') throw new NotFoundException();
    return result;
  }
}
