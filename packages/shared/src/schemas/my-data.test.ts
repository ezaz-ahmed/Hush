import { describe, expect, it } from 'vitest';
import { deletionReceiptSchema, myDataExportSchema } from './my-data.js';

const message = {
  role: 'user',
  content: 'hello',
  createdAt: '2026-11-27T10:00:00+08:00',
  citations: [{ source: 'clinic/hair-loss.md' }],
};
const conversation = {
  id: '3f0c1f4e-6b1e-4f5a-8a52-0f3a6b5c9d11',
  createdAt: '2026-11-27T10:00:00+08:00',
  messages: [message],
};
const consent = {
  purpose: 'chat',
  noticeVersion: 'v1',
  grantedAt: '2026-11-27T10:00:00+08:00',
  withdrawnAt: null,
};
const exported = {
  exportedAt: '2026-11-28T10:00:00+08:00',
  consents: [consent],
  conversations: [conversation],
};

describe('myDataExportSchema', () => {
  it('accepts a full export and an empty one', () => {
    expect(myDataExportSchema.parse(exported)).toEqual(exported);
    expect(
      myDataExportSchema.safeParse({ ...exported, consents: [], conversations: [] }).success,
    ).toBe(true);
  });

  it('accepts a withdrawn consent', () => {
    const withdrawn = { ...consent, withdrawnAt: '2026-11-28T09:00:00+08:00' };
    expect(myDataExportSchema.safeParse({ ...exported, consents: [withdrawn] }).success).toBe(true);
  });

  it.each([
    ['an extra top-level key', { ...exported, userId: 'u1' }],
    ['a bad exportedAt', { ...exported, exportedAt: 'yesterday' }],
    [
      'an internal id on a citation',
      {
        ...exported,
        conversations: [
          {
            ...conversation,
            messages: [{ ...message, citations: [{ source: 's', chunkId: 'c' }] }],
          },
        ],
      },
    ],
    [
      'guardrailDecision on a message',
      {
        ...exported,
        conversations: [
          { ...conversation, messages: [{ ...message, guardrailDecision: 'allow' }] },
        ],
      },
    ],
    [
      'a system role',
      {
        ...exported,
        conversations: [{ ...conversation, messages: [{ ...message, role: 'system' }] }],
      },
    ],
    [
      'a non-uuid conversation id',
      { ...exported, conversations: [{ ...conversation, id: 'abc' }] },
    ],
    ['an unknown consent purpose', { ...exported, consents: [{ ...consent, purpose: 'ads' }] }],
    [
      'a missing withdrawnAt',
      {
        ...exported,
        consents: [{ purpose: 'chat', noticeVersion: 'v1', grantedAt: consent.grantedAt }],
      },
    ],
  ])('rejects %s', (_name, body) => {
    expect(myDataExportSchema.safeParse(body).success).toBe(false);
  });
});

describe('deletionReceiptSchema', () => {
  it('accepts requestedAt', () => {
    const r = { requestedAt: '2026-11-28T10:00:00+08:00' };
    expect(deletionReceiptSchema.parse(r)).toEqual(r);
  });

  it.each([
    ['an empty object', {}],
    ['a bad date', { requestedAt: 'now' }],
    ['an extra key', { requestedAt: '2026-11-28T10:00:00+08:00', userId: 'u1' }],
  ])('rejects %s', (_name, body) => {
    expect(deletionReceiptSchema.safeParse(body).success).toBe(false);
  });
});
