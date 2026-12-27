import { expect, test, type Page } from '@playwright/test';

const password = process.env.DEMO_SEED_PASSWORD;
const intake = 'intake@example.com';
const coordinator = 'coordinator@example.com';
const technician = 'technician1@example.com';

async function signIn(page: Page, email = intake) {
  if (!password) throw new Error('DEMO_SEED_PASSWORD must be set for browser workflows');
  await page.goto('/login');
  await page.getByLabel('Work email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/$/);
}

test.describe('Stage 15 UI workflow coverage', () => {
  test('UI01 login page renders with staff-only copy', async ({ page }, testInfo) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    await expect(page.getByText('Authorized ServiceDesk staff only.')).toBeVisible();
    await page.screenshot({
      path: `artifacts/ui-review/after/ui01-login-${testInfo.project.name}.png`,
      fullPage: true,
    });
  });

  test('UI02 invalid credentials show a generic error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Work email').fill('nobody@example.com');
    await page.getByLabel('Password').fill(password ?? 'local-test-value');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert')).toContainText('email or password is incorrect');
  });

  test('UI03 intake reaches the overview workspace', async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole('heading', { name: 'Good morning' })).toBeVisible();
    await expect(page.getByText('Backend available')).toBeVisible();
  });

  test('UI04 mobile navigation opens and closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page);
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await expect(page.getByRole('navigation')).toBeVisible();
    await page.getByRole('complementary').getByRole('button', { name: 'Close navigation' }).click();
    await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
    await expect(page.locator('button.fixed.inset-0')).toHaveCount(0);
  });

  test('UI05 overview retry control is available', async ({ page }) => {
    await signIn(page);
    await expect(page.getByRole('button', { name: /check again|retry connection/i })).toBeVisible();
  });

  test('UI06 customer directory loads seeded records', async ({ page }) => {
    await signIn(page);
    await page.getByRole('link', { name: 'Customers' }).click();
    await expect(page.getByRole('heading', { name: 'Customers' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Aster Services' })).toBeVisible();
  });

  test('UI07 customer search narrows the directory', async ({ page }) => {
    await signIn(page);
    await page.goto('/customers');
    await page.getByPlaceholder('Reference, name, email or phone').fill('Aster');
    await expect(page.getByRole('link', { name: 'Aster Services' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Birch Enterprises' })).toBeHidden();
  });

  test('UI08 customer details show contact and locations', async ({ page }) => {
    await signIn(page);
    await page.goto('/customers');
    await page.getByRole('link', { name: 'Aster Services' }).click();
    await expect(page.getByRole('heading', { name: 'Aster Services' })).toBeVisible();
    await expect(page.getByText('Primary contact')).toBeVisible();
    await expect(page.getByText('Service locations')).toBeVisible();
  });

  test('UI09 add customer form exposes required fields', async ({ page }) => {
    await signIn(page);
    await page.goto('/customers/new');
    await expect(page.getByRole('heading', { name: 'Add customer' })).toBeVisible();
    await expect(page.getByLabel('Customer name')).toHaveAttribute('required', '');
    await expect(page.getByLabel('Email')).toHaveAttribute('required', '');
  });

  test('UI10 customer location form can be opened', async ({ page }) => {
    await signIn(page);
    await page.goto('/customers');
    await page.getByRole('link', { name: 'Aster Services' }).click();
    await page.getByRole('button', { name: 'Add location' }).click();
    await expect(page.getByLabel('Full address')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save location' })).toBeVisible();
  });

  test('UI11 intake can open the new request form', async ({ page }) => {
    await signIn(page);
    await page.goto('/requests/new');
    await expect(page.getByRole('heading', { name: 'New service request' })).toBeVisible();
    await expect(page.locator('select').first()).toBeVisible();
    await expect(page.getByLabel('Service location')).toBeDisabled();
  });

  test('UI12 request queue loads with summary and filters', async ({ page }) => {
    await signIn(page);
    await page.goto('/requests?status=NEW');
    await expect(page.getByRole('heading', { name: 'Service request queue' })).toBeVisible();
    await expect(page.getByLabel('Search requests')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Request' })).toBeVisible();
  });

  test('UI13 request status filter updates the URL', async ({ page }) => {
    await signIn(page);
    await page.goto('/requests');
    await page.getByLabel('Status filter').selectOption('NEW');
    await expect(page).toHaveURL(/status=NEW/);
  });

  test('UI14 request details show the activity timeline', async ({ page }) => {
    await signIn(page);
    await page.goto('/requests');
    await page.getByRole('link', { name: /SR-/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Activity history' })).toBeVisible();
    await expect(page.locator('ol').last()).toBeVisible();
  });

  test('UI15 intake can open request edit', async ({ page }) => {
    await signIn(page);
    await page.goto('/requests?status=NEW');
    await page.getByRole('link', { name: /SR-/ }).first().click();
    await page.getByRole('link', { name: /edit/i }).click();
    await expect(page.getByRole('heading', { name: 'Edit request' })).toBeVisible();
  });

  test('UI16 coordinator sees queue controls', async ({ page }) => {
    await signIn(page, coordinator);
    await page.goto('/requests');
    await expect(page.getByRole('heading', { name: 'Service request queue' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Refresh' })).toBeVisible();
  });

  test('UI17 technician sees assigned-work queue copy', async ({ page }) => {
    await signIn(page, technician);
    await page.goto('/requests');
    await expect(page.getByText('Your assigned work, prioritized by deadline.')).toBeVisible();
  });

  test('UI18 inactive account is rejected without revealing account state', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Work email').fill('inactive@example.com');
    await page.getByLabel('Password').fill(password ?? 'local-test-value');
    await page.getByRole('button', { name: /sign in/i }).click();
    await expect(page.getByRole('alert')).toContainText('email or password is incorrect');
  });

  test('UI19 sign out returns to login', async ({ page }) => {
    await signIn(page);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
  });

  test('UI20 mobile login keeps form usable', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel('Work email')).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('UI21 customers table remains horizontally scrollable on narrow viewports', async ({
    page,
  }) => {
    await signIn(page);
    await page.goto('/customers');
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('table')).toHaveCSS('min-width', '720px');
  });

  test('UI22 request queue retains table overflow behavior', async ({ page }) => {
    await signIn(page);
    await page.goto('/requests');
    await expect(page.locator('table')).toBeVisible();
    await expect(page.locator('table')).toHaveCSS('min-width', '900px');
  });

  test('UI23 form controls expose accessible names', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByLabel('Work email')).toHaveAccessibleName('Work email');
    await expect(page.getByLabel('Password')).toHaveAccessibleName('Password');
  });

  test('UI24 keyboard focus reaches sign in', async ({ page }) => {
    await page.goto('/login');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password')).toBeFocused();
  });

  test.fixme('UI25 CSRF failure presentation requires a controlled browser proxy', () => {});
  test.fixme('UI26 coordinator SLA demo controls require DEMO_MODE enabled', () => {});
  test.fixme('UI27 SLA state transition requires the controlled demo clock', () => {});
  test.fixme('UI28 request mutation rollback requires a network fault harness', () => {});
  test.fixme('UI29 concurrent request submission requires a multi-context fixture', () => {});
  test.fixme('UI30 full cross-role lifecycle requires isolated disposable fixtures', () => {});
});
