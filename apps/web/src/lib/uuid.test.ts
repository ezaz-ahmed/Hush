import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { newUuid } from './uuid';

describe('newUuid', () => {
  it('makes distinct v4 uuids that z.uuid() accepts', () => {
    const ids = Array.from({ length: 100 }, newUuid);
    for (const id of ids) expect(z.uuid().safeParse(id).success).toBe(true);
    expect(new Set(ids).size).toBe(100);
  });
});
