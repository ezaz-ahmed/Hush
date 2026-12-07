import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import {
  PRIVACY_NOTICE_VERSION,
  consentRequiredErrorSchema,
  type ConsentRequiredError,
} from '@hush/shared';
import type { FastifyRequest } from 'fastify';
import { isConsentValid } from './consent-valid.js';
import { CONSENT_READER, type ConsentReader } from './consent.tokens.js';

const CONSENT_REQUIRED: ConsentRequiredError = consentRequiredErrorSchema.parse({
  statusCode: 403,
  error: 'Forbidden',
  code: 'consent_required',
});

/** Fails closed: no identity -> 401; no valid `chat` consent for the current notice -> 403. */
@Injectable()
export class ConsentGuard implements CanActivate {
  constructor(@Inject(CONSENT_READER) private readonly consents: ConsentReader) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { userId } = context.switchToHttp().getRequest<FastifyRequest>();
    if (!userId) throw new UnauthorizedException();
    const latest = await this.consents.latest(userId, 'chat');
    if (!isConsentValid(latest, PRIVACY_NOTICE_VERSION)) {
      throw new ForbiddenException(CONSENT_REQUIRED);
    }
    return true;
  }
}
