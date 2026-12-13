import { expect, test } from '@playwright/test';

test('home shows API health, chat consent unlocks the question box', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('api: ok')).toBeVisible();

  // Browser -> Next rewrite -> API -> test DB (consent row) -> cookie.
  await page.goto('/chat');
  await page.getByRole('button', { name: 'I agree' }).click();
  await expect(page.getByRole('textbox', { name: 'Your question' })).toBeVisible();
});
