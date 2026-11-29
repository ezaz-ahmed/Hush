import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import ChatPage from './page';

describe('ChatPage', () => {
  it('does not render the chat input before consent is checked', () => {
    const html = renderToStaticMarkup(<ChatPage />);
    expect(html).toContain('Hush chat');
    expect(html).not.toContain('<textarea');
  });

  it('gives the My data link a 44px tap target', () => {
    expect(renderToStaticMarkup(<ChatPage />)).toMatch(/<a[^>]*min-h-11[^>]*>My data/);
  });

  it('makes main a full-height flex column', () => {
    const html = renderToStaticMarkup(<ChatPage />);
    expect(html).toMatch(/<main[^>]*class="[^"]*min-h-dvh/);
    expect(html).not.toContain('min-h-screen');
  });

  it('links to My data outside the consent gate', () => {
    const html = renderToStaticMarkup(<ChatPage />);
    expect(html).toContain('href="/my-data"');
  });
});
