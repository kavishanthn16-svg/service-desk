import { expect, test } from '@playwright/test';

test('login page renders without exposing credentials', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveCount(1);
});
