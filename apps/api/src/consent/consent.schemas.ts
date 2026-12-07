import { z } from 'zod';
import { PRIVACY_NOTICE_VERSION, grantConsentRequestSchema } from '@hush/shared';

// Only the current notice version can be granted; a stale client gets a 400 on noticeVersion.
export const currentGrantSchema = grantConsentRequestSchema.extend({
  noticeVersion: z.literal(PRIVACY_NOTICE_VERSION),
});
