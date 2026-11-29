// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PRIVACY_NOTICE_VERSION } from '@hush/shared';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MyData } from './my-data';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const consent = {
  purpose: 'chat',
  noticeVersion: PRIVACY_NOTICE_VERSION,
  grantedAt: '2026-01-01T00:00:00.000Z',
};
const receipt = { requestedAt: '2026-02-01T00:00:00.000Z' };
const exportBody = {
  exportedAt: '2026-02-01T00:00:00.000Z',
  consents: [],
  conversations: [],
};

let fetchMock: ReturnType<typeof vi.fn>;
let consoleSpies: ReturnType<typeof vi.spyOn>[];
let setItem: ReturnType<typeof vi.spyOn>;
let createUrl: ReturnType<typeof vi.fn>;
let revokeUrl: ReturnType<typeof vi.fn>;
let anchorClick: ReturnType<typeof vi.spyOn>;

// Routes by method + URL; consent GET defaults to a current consent.
const route = (over: Record<string, () => Response | Promise<Response>> = {}) =>
  fetchMock.mockImplementation((url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url}`;
    const defaults: Record<string, () => Response> = {
      'GET /api/consent': () => json(consent),
      'GET /api/me/data': () => json(exportBody),
      'DELETE /api/me': () => json(receipt, 202),
      'DELETE /api/consent': () => json(receipt, 202),
    };
    return Promise.resolve((over[key] ?? defaults[key] ?? (() => json({}, 500)))());
  });
const calls = (key: string) =>
  fetchMock.mock.calls.filter(([u, i]) => `${i?.method ?? 'GET'} ${u}` === key);

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  createUrl = vi.fn(() => 'blob:x');
  revokeUrl = vi.fn();
  URL.createObjectURL = createUrl as unknown as typeof URL.createObjectURL;
  URL.revokeObjectURL = revokeUrl as unknown as typeof URL.revokeObjectURL;
  anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  consoleSpies = (['error', 'warn', 'log', 'info', 'debug'] as const).map((m) =>
    vi.spyOn(console, m).mockImplementation(() => {}),
  );
  setItem = vi.spyOn(Storage.prototype, 'setItem');
});

afterEach(() => {
  cleanup();
  try {
    for (const s of consoleSpies) expect(s).not.toHaveBeenCalled();
    expect(setItem).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});

const btn = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;
const withdrawBtn = () => screen.findByRole('button', { name: 'Withdraw consent' });

describe('MyData download', () => {
  it('disables the button while pending, then saves a dated JSON file and revokes the URL', async () => {
    let resolve!: (r: Response) => void;
    route({ 'GET /api/me/data': () => new Promise<Response>((r) => (resolve = r)) as never });
    render(<MyData />);
    await userEvent.setup().click(btn('Download my conversations'));
    const pending = await screen.findByRole('button', { name: 'Preparing download...' });
    expect((pending as HTMLButtonElement).disabled).toBe(true);
    resolve(json(exportBody));
    await waitFor(() => expect(revokeUrl).toHaveBeenCalledWith('blob:x'));
    expect(calls('GET /api/me/data')).toHaveLength(1);
    const blob = createUrl.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe('application/json');
    expect(JSON.parse(await blob.text())).toEqual(exportBody);
    expect(anchorClick).toHaveBeenCalledTimes(1);
    const a = anchorClick.mock.contexts[0] as HTMLAnchorElement;
    expect(a.download).toMatch(/^hush-my-data-\d{4}-\d{2}-\d{2}\.json$/);
    expect(btn('Download my conversations').disabled).toBe(false);
  });

  it('shows the fixed error and re-enables the button on failure', async () => {
    route({ 'GET /api/me/data': () => json({}, 500) });
    render(<MyData />);
    await userEvent.setup().click(btn('Download my conversations'));
    expect((await screen.findByRole('alert')).textContent).toBe(
      "We couldn't download your data. Please try again.",
    );
    expect(btn('Download my conversations').disabled).toBe(false);
    expect(createUrl).not.toHaveBeenCalled();
  });

  it('treats an invalid body as a failure with no file', async () => {
    route({ 'GET /api/me/data': () => json({ userId: 'x' }) });
    render(<MyData />);
    await userEvent.setup().click(btn('Download my conversations'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(createUrl).not.toHaveBeenCalled();
    expect(anchorClick).not.toHaveBeenCalled();
  });
});

describe('MyData delete', () => {
  it('first click only asks for confirmation and focuses the confirm button', async () => {
    route();
    render(<MyData />);
    await userEvent.setup().click(btn('Delete all my data'));
    expect(screen.getByText(/permanently deletes your conversations/)).toBeTruthy();
    expect(document.activeElement).toBe(btn('Yes, delete everything'));
    expect(calls('DELETE /api/me')).toHaveLength(0);
  });

  it('Cancel hides the confirmation, sends nothing and returns focus', async () => {
    route();
    render(<MyData />);
    const user = userEvent.setup();
    await user.click(btn('Delete all my data'));
    await user.click(btn('Cancel'));
    expect(screen.queryByRole('button', { name: 'Yes, delete everything' })).toBeNull();
    expect(document.activeElement).toBe(btn('Delete all my data'));
    expect(calls('DELETE /api/me')).toHaveLength(0);
  });

  it('confirm sends one DELETE /api/me and replaces the page with a status and home link', async () => {
    route();
    render(<MyData />);
    const user = userEvent.setup();
    await user.click(btn('Delete all my data'));
    await user.click(btn('Yes, delete everything'));
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Your data is being deleted.');
    expect(document.activeElement).toBe(status);
    expect(calls('DELETE /api/me')).toHaveLength(1);
    expect(screen.getByRole('link', { name: /home/i }).getAttribute('href')).toBe('/');
    expect(screen.queryByRole('button', { name: 'Delete all my data' })).toBeNull();
  });

  it('shows the delete error and keeps the sections on failure', async () => {
    route({ 'DELETE /api/me': () => json({}, 500) });
    render(<MyData />);
    const user = userEvent.setup();
    await user.click(btn('Delete all my data'));
    await user.click(btn('Yes, delete everything'));
    expect((await screen.findByRole('alert')).textContent).toBe(
      "We couldn't delete your data. Please try again.",
    );
    expect(screen.queryByRole('status')).toBeNull();
    expect(btn('Delete all my data').disabled).toBe(false);
    expect(document.activeElement).toBe(btn('Delete all my data'));
  });

  it('does not show success for a 2xx without a valid receipt', async () => {
    route({ 'DELETE /api/me': () => json({ nope: 1 }, 202) });
    render(<MyData />);
    const user = userEvent.setup();
    await user.click(btn('Delete all my data'));
    await user.click(btn('Yes, delete everything'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('MyData tap targets', () => {
  it('gives every button and the home link min-h-11', async () => {
    route();
    render(<MyData />);
    const user = userEvent.setup();
    await withdrawBtn();
    await user.click(btn('Delete all my data'));
    for (const b of screen.getAllByRole('button')) expect(b.className).toContain('min-h-11');
    await user.click(btn('Yes, delete everything'));
    const link = await screen.findByRole('link', { name: /home/i });
    expect(link.className).toContain('min-h-11');
  });
});

describe('MyData withdraw', () => {
  it('shows version and date plus the button for a current consent', async () => {
    route();
    render(<MyData />);
    expect(screen.getByText('Checking...')).toBeTruthy();
    await withdrawBtn();
    expect(
      screen.getByText(new RegExp(`You agreed to privacy notice ${PRIVACY_NOTICE_VERSION} on `)),
    ).toBeTruthy();
  });

  it('shows "You have not given consent." and no button when getConsent fails', async () => {
    route({ 'GET /api/consent': () => json({}, 404) });
    render(<MyData />);
    expect(await screen.findByText('You have not given consent.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Withdraw consent' })).toBeNull();
  });

  it('confirm sends one DELETE /api/consent and shows the status message', async () => {
    route();
    render(<MyData />);
    const user = userEvent.setup();
    await user.click(await withdrawBtn());
    expect(screen.getByText(/Withdrawing consent also deletes all your data/)).toBeTruthy();
    expect(calls('DELETE /api/consent')).toHaveLength(0);
    expect(document.activeElement).toBe(btn('Yes, withdraw and delete'));
    await user.click(btn('Yes, withdraw and delete'));
    expect((await screen.findByRole('status')).textContent).toContain('is being deleted');
    expect(calls('DELETE /api/consent')).toHaveLength(1);
  });

  it('Cancel returns focus; failure shows the withdraw error', async () => {
    route({ 'DELETE /api/consent': () => json({}, 500) });
    render(<MyData />);
    const user = userEvent.setup();
    await user.click(await withdrawBtn());
    await user.click(btn('Cancel'));
    expect(document.activeElement).toBe(btn('Withdraw consent'));
    await user.click(btn('Withdraw consent'));
    await user.click(btn('Yes, withdraw and delete'));
    expect((await screen.findByRole('alert')).textContent).toBe(
      "We couldn't withdraw your consent. Please try again.",
    );
    expect(document.activeElement).toBe(btn('Withdraw consent'));
  });

  it('offers withdraw for a consent to an older notice version', async () => {
    route({ 'GET /api/consent': () => json({ ...consent, noticeVersion: 'v0' }) });
    render(<MyData />);
    await withdrawBtn();
    expect(screen.getByText(/You agreed to privacy notice v0 on /)).toBeTruthy();
  });
});

describe('MyData concurrency and lifecycle', () => {
  it('disables the other action buttons while one request is pending', async () => {
    route({ 'GET /api/me/data': () => new Promise<Response>(() => {}) as never });
    render(<MyData />);
    await withdrawBtn();
    await userEvent.setup().click(btn('Download my conversations'));
    await screen.findByRole('button', { name: 'Preparing download...' });
    expect(btn('Delete all my data').disabled).toBe(true);
    expect(btn('Withdraw consent').disabled).toBe(true);
  });

  it('sends one DELETE on a double-click of confirm and disables the other buttons while in flight', async () => {
    route({ 'DELETE /api/me': () => new Promise<Response>(() => {}) as never });
    render(<MyData />);
    await withdrawBtn();
    await userEvent.setup().click(btn('Delete all my data'));
    const yes = btn('Yes, delete everything');
    act(() => {
      yes.click();
      yes.click();
    });
    expect(calls('DELETE /api/me')).toHaveLength(1);
    expect(btn('Delete all my data').disabled).toBe(true);
    expect(btn('Download my conversations').disabled).toBe(true);
    expect(btn('Withdraw consent').disabled).toBe(true);
  });

  it('aborts in-flight requests on unmount without showing an error', async () => {
    let signal!: AbortSignal;
    route();
    const { unmount } = render(<MyData />);
    await withdrawBtn();
    fetchMock.mockImplementation((_u: string, init: RequestInit) => {
      signal = init.signal as AbortSignal;
      return new Promise((_r, rej) =>
        signal.addEventListener('abort', () => rej(new DOMException('x', 'AbortError'))),
      );
    });
    await userEvent.setup().click(btn('Download my conversations'));
    await waitFor(() => expect(signal).toBeDefined());
    unmount();
    expect(signal.aborted).toBe(true);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not save the export if unmounted before the response is handled', async () => {
    let resolve!: (r: Response) => void;
    route({ 'GET /api/me/data': () => new Promise<Response>((r) => (resolve = r)) as never });
    const { unmount } = render(<MyData />);
    await userEvent.setup().click(btn('Download my conversations'));
    await screen.findByRole('button', { name: 'Preparing download...' });
    unmount();
    resolve(json(exportBody));
    await new Promise((r) => setTimeout(r, 20));
    expect(createUrl).not.toHaveBeenCalled();
  });
});
