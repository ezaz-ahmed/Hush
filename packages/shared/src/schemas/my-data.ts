import { z } from 'zod';
import { consentPurposeSchema } from './consent.js';

const datetime = z.iso.datetime({ offset: true });

export const exportedConsentSchema = z.strictObject({
  purpose: consentPurposeSchema,
  noticeVersion: z.string().min(1),
  grantedAt: datetime,
  withdrawnAt: datetime.nullable(),
});
export type ExportedConsent = z.infer<typeof exportedConsentSchema>;

// No internal ids, guardrail_decision or prompt_version: patients get their content only.
export const exportedMessageSchema = z.strictObject({
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  createdAt: datetime,
  citations: z.array(z.strictObject({ source: z.string() })),
});
export type ExportedMessage = z.infer<typeof exportedMessageSchema>;

export const exportedConversationSchema = z.strictObject({
  id: z.uuid(),
  createdAt: datetime,
  messages: z.array(exportedMessageSchema),
});
export type ExportedConversation = z.infer<typeof exportedConversationSchema>;

export const myDataExportSchema = z.strictObject({
  exportedAt: datetime,
  consents: z.array(exportedConsentSchema),
  conversations: z.array(exportedConversationSchema),
});
export type MyDataExport = z.infer<typeof myDataExportSchema>;

export const deletionReceiptSchema = z.strictObject({ requestedAt: datetime });
export type DeletionReceipt = z.infer<typeof deletionReceiptSchema>;
