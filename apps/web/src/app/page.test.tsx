import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { status } from '../lib/status';
import HomePage from './page';

vi.mock('../lib/status', () => ({ status: vi.fn() }));

describe('HomePage', () => {
  it('shows the API as ok when healthy', async () => {
    vi.mocked(status).mockResolvedValue({ ok: true, service: 'api' });

    const html = renderToStaticMarkup(await HomePage());

    expect(html).toContain('>Hush</h1>');
    expect(html).toContain('>api: ok</p>');
  });

  it('shows the API as down when unhealthy', async () => {
    vi.mocked(status).mockResolvedValue({ ok: false, service: 'api' });

    const html = renderToStaticMarkup(await HomePage());

    expect(html).toContain('>api: down</p>');
  });

  it('gives the My data link a 44px tap target', async () => {
    vi.mocked(status).mockResolvedValue({ ok: true, service: 'api' });
    expect(renderToStaticMarkup(await HomePage())).toMatch(/<a[^>]*min-h-11[^>]*>My data/);
  });

  it('links to My data', async () => {
    vi.mocked(status).mockResolvedValue({ ok: true, service: 'api' });

    const html = renderToStaticMarkup(await HomePage());

    expect(html).toContain('href="/my-data"');
  });
});

describe('HomePage height', () => {
  it('uses dvh, not screen height', async () => {
    vi.mocked(status).mockResolvedValue({ ok: true, service: 'api' });
    const html = renderToStaticMarkup(await HomePage());
    expect(html).toContain('min-h-dvh');
    expect(html).not.toContain('min-h-screen');
  });
});
