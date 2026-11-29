import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import MyDataPage, { metadata } from './page';

describe('MyDataPage', () => {
  const html = renderToStaticMarkup(<MyDataPage />);

  it('sets the page title', () => {
    expect(metadata.title).toBe('My data · Hush');
  });

  it('renders the heading and the three sections without a consent gate', () => {
    expect(html).toMatch(/<h1[^>]*>My data<\/h1>/);
    for (const h of ['Download my conversations', 'Delete all my data', 'Withdraw consent']) {
      expect(html).toMatch(new RegExp(`<h2[^>]*>${h}</h2>`));
    }
    expect(html).not.toContain('I agree');
  });
});
