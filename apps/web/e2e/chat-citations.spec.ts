import { expect, test } from '@playwright/test';

test('a question is answered with a streamed, cited answer and a source panel', async ({
  page,
}) => {
  await page.goto('/chat');
  await page.getByRole('button', { name: 'I agree' }).click();
  await page
    .getByRole('textbox', { name: 'Your question' })
    .fill('How much does a Hush Health consultation cost?');

  const responsePromise = page.waitForResponse(
    (r) => r.url().endsWith('/api/chat') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Send' }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toContain('text/event-stream');

  const conversation = page.getByRole('region', { name: 'Conversation' });
  await expect(
    conversation.getByText('A first consultation is priced in the pricing FAQ'),
  ).toBeVisible();

  const marker = conversation.getByRole('link', { name: 'Source 1: Hush Health pricing FAQ' });
  await expect(marker).toBeVisible();
  const sources = conversation.getByRole('region', { name: 'Sources' });
  const first = sources.getByRole('listitem').first();
  await expect(first).toContainText('Hush Health pricing FAQ');
  await expect(first.locator('p')).not.toBeEmpty();
  const id = await first.getAttribute('id');
  await expect(marker).toHaveAttribute('href', `#${id}`);
});
