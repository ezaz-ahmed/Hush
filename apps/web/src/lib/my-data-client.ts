import {
  deletionReceiptSchema,
  myDataExportSchema,
  type DeletionReceipt,
  type MyDataExport,
} from '@hush/shared';
import type { ZodType } from 'zod';

export type ExportResult = { ok: true; data: MyDataExport } | { ok: false };
export type DeletionResult = { ok: true; receipt: DeletionReceipt } | { ok: false };

// Any failure (HTTP, network, abort, bad body) is { ok: false }: callers never show success without a valid body.
const request = async <T>(
  url: string,
  init: RequestInit,
  schema: ZodType<T>,
): Promise<{ ok: true; value: T } | { ok: false }> => {
  try {
    const res = await fetch(url, init);
    if (!res.ok) return { ok: false };
    const parsed = schema.safeParse(await res.json());
    return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
  } catch {
    return { ok: false };
  }
};

const toReceipt = (r: Awaited<ReturnType<typeof request<DeletionReceipt>>>): DeletionResult =>
  r.ok ? { ok: true, receipt: r.value } : { ok: false };

/** GET the caller's own data via the same-origin /api/me/data rewrite. Never throws. */
export const exportMyData = async (signal: AbortSignal): Promise<ExportResult> => {
  const r = await request('/api/me/data', { signal }, myDataExportSchema);
  return r.ok ? { ok: true, data: r.value } : { ok: false };
};

/** DELETE all of the caller's data. Never throws. */
export const deleteMyData = async (signal: AbortSignal): Promise<DeletionResult> =>
  toReceipt(await request('/api/me', { method: 'DELETE', signal }, deletionReceiptSchema));

/** DELETE the active consent (server also deletes the data). Never throws. */
export const withdrawConsent = async (signal: AbortSignal): Promise<DeletionResult> =>
  toReceipt(await request('/api/consent', { method: 'DELETE', signal }, deletionReceiptSchema));
