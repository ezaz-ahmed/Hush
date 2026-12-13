import { describe, expect, it } from 'vitest';
import { refuseProduction } from './refuse-production.js';

describe('refuseProduction', () => {
  it.each(['production', ' Production ', 'PRODUCTION'])('throws for %j', (value) => {
    expect(() => refuseProduction({ NODE_ENV: value })).toThrow(/refusing/);
  });

  it.each([undefined, 'development', 'test'])('passes for %j', (value) => {
    expect(() => refuseProduction({ NODE_ENV: value })).not.toThrow();
  });
});
