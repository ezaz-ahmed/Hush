import { afterEach, describe, expect, it, vi } from 'vitest';
import { deleteMyData, exportMyData, withdrawConsent } from './my-data-client';

const exported = {
  exportedAt: '2026-01-01T00:00:00.000Z',
  consents: [],
  conversations: [],
};
const receipt = { requestedAt: '2026-01-01T00:00:00.000Z' };
const stubFetch = (impl: () => Promise<Response>) => {
  const fn = vi.fn(impl);
  vi.stubGlobal('fetch', fn);
  return fn;
};
const respond = (status: number, body: unknown) =>
  stubFetch(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
const signal = new AbortController().signal;

afterEach(() => vi.unstubAllGlobals());

const failures = (call: () => Promise<unknown>, okStatus: number, body: unknown) => {
  it.each([401, 404, 500])('returns ok:false on %i', async (status) => {
    respond(status, body);
    expect(await call()).toEqual({ ok: false });
  });
  it('returns ok:false on an invalid body', async () => {
    respond(okStatus, { ...(body as object), extra: 1 });
    expect(await call()).toEqual({ ok: false });
  });
  it('returns ok:false on a non-JSON body', async () => {
    stubFetch(() => Promise.resolve(new Response('nope', { status: okStatus })));
    expect(await call()).toEqual({ ok: false });
  });
  it('returns ok:false when fetch rejects', async () => {
    stubFetch(() => Promise.reject(new TypeError('offline')));
    expect(await call()).toEqual({ ok: false });
  });
};

describe('exportMyData', () => {
  it('GETs /api/me/data with the signal and returns the export', async () => {
    const fn = respond(200, exported);
    expect(await exportMyData(signal)).toEqual({ ok: true, data: exported });
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/me/data');
    expect(init.method).toBeUndefined();
    expect(init.signal).toBe(signal);
  });
  failures(() => exportMyData(signal), 200, exported);
});

describe.each([
  ['deleteMyData', deleteMyData, '/api/me'],
  ['withdrawConsent', withdrawConsent, '/api/consent'],
])('%s', (_name, fnUnderTest, path) => {
  it(`DELETEs ${path} with the signal and returns the receipt`, async () => {
    const fn = respond(202, receipt);
    expect(await fnUnderTest(signal)).toEqual({ ok: true, receipt });
    const [url, init] = fn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(path);
    expect(init.method).toBe('DELETE');
    expect(init.signal).toBe(signal);
  });
  failures(() => fnUnderTest(signal), 202, receipt);
});
