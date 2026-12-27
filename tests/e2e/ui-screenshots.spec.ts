import { expect, test } from '@playwright/test';

test('UI visual audit captures the primary authenticated surfaces', async ({ page }, testInfo) => {
  const password = process.env.DEMO_SEED_PASSWORD;
  if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for UI screenshots');
  const directory = process.env.UI_SCREENSHOT_DIR ?? 'after';
  const shot = async (name: string) => {
    await page.screenshot({
      path: `artifacts/ui-review/${directory}/${name}-${testInfo.project.name}.png`,
      fullPage: true,
    });
  };
  await page.goto('/login');
  await page.getByLabel('Work email').fill('intake@example.com');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$/);
  await shot('overview');
  await page.goto('/customers');
  await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
  await shot('customers');
  await page.goto('/customers/new');
  await shot('customer-form');
  await page.goto('/requests');
  await expect(page.getByRole('heading', { name: 'Service request queue' })).toBeVisible();
  await shot('requests');
  await page.getByRole('link', { name: /SR-/ }).first().click();
  await expect(page.getByRole('heading', { name: 'Activity history' })).toBeVisible();
  await shot('request-details');
});
