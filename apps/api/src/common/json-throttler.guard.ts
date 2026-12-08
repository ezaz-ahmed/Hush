import { HttpException, HttpStatus, Injectable, type ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard, type ThrottlerLimitDetail } from '@nestjs/throttler';
import type { RateLimitError } from '@hush/shared';

@Injectable()
export class JsonThrottlerGuard extends ThrottlerGuard {
  // Body and header carry only the wait time: no tracker, key or limit name (rule 2).
  protected override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    const retryAfter = Math.max(1, Math.ceil(detail.timeToBlockExpire));
    this.setResponseHeader(context.switchToHttp().getResponse(), 'Retry-After', retryAfter);
    const body: RateLimitError = {
      statusCode: 429,
      error: 'Too Many Requests',
      retryAfter,
    };
    throw new HttpException(body, HttpStatus.TOO_MANY_REQUESTS);
  }
}
