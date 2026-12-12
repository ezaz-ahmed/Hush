import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const COOKIE_SECRET = 'test-cookie-secret-0123456789-abcdefghij';
const base = { DATABASE_URL: 'postgresql://test:test@localhost:5432/hush_test', COOKIE_SECRET };

describe('validateEnv', () => {
  it('requires DATABASE_URL, naming it without a value', () => {
    expect(() => validateEnv({ COOKIE_SECRET })).toThrow(new Error('Invalid env: DATABASE_URL'));
  });

  it('treats an empty DATABASE_URL as missing', () => {
    expect(() => validateEnv({ COOKIE_SECRET, DATABASE_URL: '' })).toThrow(
      new Error('Invalid env: DATABASE_URL'),
    );
  });

  it('defaults PORT to 5555', () => {
    expect(validateEnv(base)).toEqual({
      PORT: 5555,
      ANTHROPIC_MODEL: 'claude-haiku-5-5',
      CHAT_RATE_LIMIT_PER_USER: 10,
      CHAT_RATE_LIMIT_PER_IP: 30,
      CONSENT_RATE_LIMIT_PER_IP: 10,
      ...base,
    });
  });

  it('coerces PORT from a string', () => {
    expect(validateEnv({ ...base, PORT: '6000' })).toEqual({
      PORT: 6000,
      ANTHROPIC_MODEL: 'claude-haiku-5-5',
      CHAT_RATE_LIMIT_PER_USER: 10,
      CHAT_RATE_LIMIT_PER_IP: 30,
      CONSENT_RATE_LIMIT_PER_IP: 10,
      ...base,
    });
  });

  it.each(['abc', '0', '70000'])('rejects PORT=%s with only the variable name', (PORT) => {
    // Exact message: anything more (zod's text, the value) fails, which pins "names only".
    expect(() => validateEnv({ ...base, PORT })).toThrow(new Error('Invalid env: PORT'));
  });

  it('never puts env values in the error', () => {
    expect(() => validateEnv({ ...base, PORT: 'abc', SECRET: 'hunter2' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
    );
    expect(() => validateEnv({ ...base, PORT: 'hunter2' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
    );
  });

  describe.each(['DATABASE_URL', 'DATABASE_URL_UNPOOLED'])('%s', (name) => {
    it.each([
      'postgres://u:p@h/db',
      'postgresql://u:p@h/db',
      'postgresql://u:p@ep-xxx-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require',
    ])('accepts %s unchanged', (url) => {
      expect(validateEnv({ ...base, [name]: url })).toEqual({
        PORT: 5555,
        ANTHROPIC_MODEL: 'claude-haiku-5-5',
        CHAT_RATE_LIMIT_PER_USER: 10,
        CHAT_RATE_LIMIT_PER_IP: 30,
        CONSENT_RATE_LIMIT_PER_IP: 10,
        ...base,
        [name]: url,
      });
    });

    it.each([
      '  ',
      'not-a-url',
      'mysql://u:p@h/db',
      'https://h/db',
      'postgresql://',
      'postgresql:///db',
      'postgres:h',
    ])('rejects %j', (value) => {
      expect(() => validateEnv({ ...base, [name]: value })).toThrow(
        new Error(`Invalid env: ${name}`),
      );
    });

    it('never puts the value in the error', () => {
      expect(() => validateEnv({ ...base, [name]: 'postgresql://u:hunter2@h:bad/db' })).toThrow(
        expect.objectContaining({ message: expect.not.stringContaining('hunter2') }),
      );
    });
  });

  it('treats an empty DATABASE_URL_UNPOOLED as unset (key absent from the result)', () => {
    expect(validateEnv({ ...base, DATABASE_URL_UNPOOLED: '' })).toStrictEqual({
      PORT: 5555,
      ANTHROPIC_MODEL: 'claude-haiku-5-5',
      CHAT_RATE_LIMIT_PER_USER: 10,
      CHAT_RATE_LIMIT_PER_IP: 30,
      CONSENT_RATE_LIMIT_PER_IP: 10,
      ...base,
    });
  });

  describe('VOYAGE_API_KEY', () => {
    it('is optional (key absent when unset)', () => {
      expect(validateEnv(base)).toStrictEqual({
        PORT: 5555,
        ANTHROPIC_MODEL: 'claude-haiku-5-5',
        CHAT_RATE_LIMIT_PER_USER: 10,
        CHAT_RATE_LIMIT_PER_IP: 30,
        CONSENT_RATE_LIMIT_PER_IP: 10,
        ...base,
      });
    });

    it('treats a blank value as unset (key absent from the result)', () => {
      expect(validateEnv({ ...base, VOYAGE_API_KEY: '' })).toStrictEqual({
        PORT: 5555,
        ANTHROPIC_MODEL: 'claude-haiku-5-5',
        CHAT_RATE_LIMIT_PER_USER: 10,
        CHAT_RATE_LIMIT_PER_IP: 30,
        CONSENT_RATE_LIMIT_PER_IP: 10,
        ...base,
      });
    });

    it('passes a set value through', () => {
      expect(validateEnv({ ...base, VOYAGE_API_KEY: 'pa-test' })).toStrictEqual({
        PORT: 5555,
        ANTHROPIC_MODEL: 'claude-haiku-5-5',
        CHAT_RATE_LIMIT_PER_USER: 10,
        CHAT_RATE_LIMIT_PER_IP: 30,
        CONSENT_RATE_LIMIT_PER_IP: 10,
        ...base,
        VOYAGE_API_KEY: 'pa-test',
      });
    });
  });

  describe('ANTHROPIC_API_KEY', () => {
    it('is optional (key absent when unset)', () => {
      expect(validateEnv(base)).not.toHaveProperty('ANTHROPIC_API_KEY');
    });

    it('treats a blank value as unset (key absent from the result)', () => {
      expect(validateEnv({ ...base, ANTHROPIC_API_KEY: '' })).not.toHaveProperty(
        'ANTHROPIC_API_KEY',
      );
    });

    it('passes a set value through', () => {
      expect(validateEnv({ ...base, ANTHROPIC_API_KEY: 'sk-ant-test' })).toHaveProperty(
        'ANTHROPIC_API_KEY',
        'sk-ant-test',
      );
    });
  });

  describe('ANTHROPIC_MODEL', () => {
    it('defaults to claude-haiku-5-5', () => {
      expect(validateEnv(base).ANTHROPIC_MODEL).toBe('claude-haiku-5-5');
    });

    it('falls back to the default when blank', () => {
      expect(validateEnv({ ...base, ANTHROPIC_MODEL: '' }).ANTHROPIC_MODEL).toBe(
        'claude-haiku-5-5',
      );
    });

    it('passes a set value through', () => {
      expect(validateEnv({ ...base, ANTHROPIC_MODEL: 'claude-test' }).ANTHROPIC_MODEL).toBe(
        'claude-test',
      );
    });
  });

  describe('COOKIE_SECRET', () => {
    const noSecret = { DATABASE_URL: base.DATABASE_URL };

    it('is required', () => {
      expect(() => validateEnv(noSecret)).toThrow(new Error('Invalid env: COOKIE_SECRET'));
    });

    it('rejects blank and under 32 chars, never echoing the value', () => {
      for (const value of ['', 'x'.repeat(31)]) {
        expect(() => validateEnv({ ...noSecret, COOKIE_SECRET: value })).toThrow(
          new Error('Invalid env: COOKIE_SECRET'),
        );
      }
    });

    it('rejects the .env.example placeholder, never echoing it', () => {
      const example = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8')
        .split('\n')
        .find((l) => l.startsWith('COOKIE_SECRET='))
        ?.slice('COOKIE_SECRET='.length);
      expect(example).toMatch(/^replace-with/);
      expect(() => validateEnv({ ...noSecret, COOKIE_SECRET: example })).toThrow(
        new Error('Invalid env: COOKIE_SECRET'),
      );
    });

    it('accepts a random-looking 40 char value', () => {
      const value = 'q8Zk3vN1xT7mR4pW9sB2cY6dH0jL5fGa8uEi3oXv';
      expect(validateEnv({ ...noSecret, COOKIE_SECRET: value }).COOKIE_SECRET).toBe(value);
    });

    it('accepts exactly 32 chars', () => {
      const value = 'x'.repeat(32);
      expect(validateEnv({ ...noSecret, COOKIE_SECRET: value }).COOKIE_SECRET).toBe(value);
    });
  });

  describe.each([
    ['CHAT_RATE_LIMIT_PER_USER', 10],
    ['CHAT_RATE_LIMIT_PER_IP', 30],
    ['CONSENT_RATE_LIMIT_PER_IP', 10],
  ] as const)('%s', (name, fallback) => {
    it(`defaults to ${fallback}`, () => {
      expect(validateEnv(base)[name]).toBe(fallback);
    });

    it('falls back to the default when blank', () => {
      expect(validateEnv({ ...base, [name]: '' })[name]).toBe(fallback);
    });

    it('coerces a string', () => {
      expect(validateEnv({ ...base, [name]: '7' })[name]).toBe(7);
    });

    it.each(['0', '-1', '1.5', 'abc'])('rejects %s with only the variable name', (value) => {
      expect(() => validateEnv({ ...base, [name]: value })).toThrow(
        new Error(`Invalid env: ${name}`),
      );
    });
  });

  describe('TRUST_PROXY', () => {
    it('is absent when unset or blank', () => {
      expect(validateEnv(base)).not.toHaveProperty('TRUST_PROXY');
      expect(validateEnv({ ...base, TRUST_PROXY: '' })).not.toHaveProperty('TRUST_PROXY');
      expect(validateEnv({ ...base, TRUST_PROXY: '  ' })).not.toHaveProperty('TRUST_PROXY');
    });

    it.each(['127.0.0.1', '127.0.0.1,::1', '10.0.0.0/8', 'fd00::/16', '127.0.0.1, ::1'])(
      'accepts %s unchanged',
      (TRUST_PROXY) => {
        expect(validateEnv({ ...base, TRUST_PROXY }).TRUST_PROXY).toBe(TRUST_PROXY);
      },
    );

    it.each([
      'true',
      '*',
      'all',
      '1',
      'localhost',
      '127.0.0.1/33',
      '::1/129',
      '0.0.0.0/0',
      '::/0',
      '127.0.0.1,',
      '::ffff:0.0.0.0/96',
      '::ffff:0:0/96',
      '::ffff:127.0.0.1',
      '0.0.0.0/1,128.0.0.0/1',
      '::/1,8000::/1',
      '10.0.0.0/7',
      'fd00::/15',
      'fe80::1%eth0',
      '::ffff:0:0%eth0/96',
    ])('rejects %s', (TRUST_PROXY) => {
      expect(() => validateEnv({ ...base, TRUST_PROXY })).toThrow(
        new Error('Invalid env: TRUST_PROXY'),
      );
    });
  });
});
