import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./globals.css', import.meta.url), 'utf8');

describe('globals.css focus ring', () => {
  it('has one :focus-visible rule with a 2px neutral-900 outline and offset', () => {
    const rule = /:focus-visible\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toMatch(/outline:\s*2px solid var\(--color-neutral-900\)/);
    expect(rule).toMatch(/outline-offset:\s*2px/);
  });

  it('never removes the outline', () => {
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
  });
});
