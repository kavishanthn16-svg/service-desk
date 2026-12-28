import { expect, test, type Page } from '@playwright/test';

const password = process.env.DEMO_SEED_PASSWORD;
const intake = 'intake@example.com';
const coordinator = 'coordinator@example.com';
const technician = 'technician1@example.com';
const apiBaseUrl = process.env.PLAYWRIGHT_API_BASE_URL ?? 'http://localhost:3000';

type ApiResult = { status: number; body: any };

async function apiRequest(
  page: Page,
  path: string,
  options: { method?: string; body?: unknown; csrf?: boolean } = {},
): Promise<ApiResult> {
  return page.evaluate(
    async ({ baseUrl, requestPath, method, body, csrf }) => {
      let csrfToken: string | undefined;
      if (csrf) {
        const csrfResponse = await fetch(`${baseUrl}/auth/csrf`, { credentials: 'include' });
        csrfToken = ((await csrfResponse.json()) as { csrfToken: string }).csrfToken;
      }
      const response = await fetch(`${baseUrl}${requestPath}`, {
        method,
        credentials: 'include',
        headers: {
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    },
    {
      baseUrl: apiBaseUrl,
      requestPath: path,
      method: options.method ?? 'GET',
      body: options.body,
      csrf: options.csrf ?? false,
    },
  );
}

async function fixtureLocation(page: Page) {
  const customers = await apiRequest(page, '/customers?pageSize=1');
  const customer = customers.body.items[0];
  const locations = await apiRequest(page, `/customers/${customer.id}/locations`);
  return { customerId: customer.id as string, locationId: locations.body[0].id as string };
}

async function createFixtureRequest(page: Page, suffix: string) {
  const fixture = await fixtureLocation(page);
  const result = await apiRequest(page, '/requests', {
    method: 'POST',
    csrf: true,
    body: {
      ...fixture,
      category: 'Final review',
      title: `Stage 17 ${suffix}`,
      description: 'Disposable browser verification request.',
      priority: 'NORMAL',
      clientRequestId: crypto.randomUUID(),
    },
  });
  expect([200, 201]).toContain(result.status);
  return result.body as {
    id: string;
    version: number;
    status: string;
    assignedTechnicianId?: string;
  };
}

async function applyAction(page: Page, id: string, action: string, version: number, extra = {}) {
  const result = await apiRequest(page, `/requests/${id}/status`, {
    method: 'PATCH',
    csrf: true,
    body: { action, version, ...extra },
  });
  expect(result.status).toBe(200);
  return result.body as { id: string; version: number; status: string };
}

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
    await page.goto('/customers');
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
    await page.getByRole('button', { name: 'Log out' }).click();
    await page.locator('[role="dialog"] button').filter({ hasText: 'Log out' }).click();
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

  test('UI25 CSRF failure is rejected while the browser session remains usable', async ({
    page,
  }) => {
    await signIn(page);
    const response = await page.evaluate(async (baseUrl) => {
      const result = await fetch(`${baseUrl}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      return result.status;
    }, apiBaseUrl);
    expect(response).toBe(403);
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  test('UI26 coordinator can see the enabled SLA demonstration controls', async ({ page }) => {
    await signIn(page, coordinator);
    await page.goto('/requests');
    await expect(page.getByRole('heading', { name: 'SLA Demonstration' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Before deadline' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'At deadline' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'After deadline' })).toBeVisible();
  });

  test('UI27 SLA demonstration changes evaluation state through the UI', async ({ page }) => {
    await signIn(page, coordinator);
    await page.goto('/requests');
    const requestSelect = page.getByLabel('Demo request');
    await expect
      .poll(() => requestSelect.locator('option').count(), { timeout: 10000 })
      .toBeGreaterThan(1);
    await requestSelect.selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Before deadline' }).click();
    await expect(page.getByText('Simulated evaluation time:')).toBeVisible();
    const before = await page.getByText('Simulated evaluation time:').textContent();
    await page.getByRole('button', { name: 'After deadline' }).click();
    await expect(page.getByText('Simulated evaluation time:')).not.toHaveText(before ?? '');
  });

  test('UI28 failed request mutation shows rollback guidance and keeps the form', async ({
    page,
  }) => {
    await signIn(page);
    const request = await createFixtureRequest(page, 'rollback');
    await page.goto(`/requests/${request.id}/edit`);
    await page.route(`${apiBaseUrl}/requests/${request.id}`, async (route) => {
      if (route.request().method() === 'PATCH') await route.abort('failed');
      else await route.continue();
    });
    await page.getByLabel('Title').fill('Mutation should not persist');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(/Refresh the request and try again/i)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Edit request' })).toBeVisible();
  });

  test('UI29 concurrent browser contexts submit one idempotent request', async ({ browser }) => {
    const first = await browser.newContext();
    const second = await browser.newContext();
    const firstPage = await first.newPage();
    const secondPage = await second.newPage();
    try {
      await signIn(firstPage);
      await signIn(secondPage);
      const fixture = await fixtureLocation(firstPage);
      const clientRequestId = crypto.randomUUID();
      const body = {
        ...fixture,
        category: 'Concurrent submission',
        title: 'Idempotent browser request',
        description: 'Two browser sessions submit the same client request id.',
        priority: 'NORMAL',
        clientRequestId,
      };
      const [left, right] = await Promise.all([
        apiRequest(firstPage, '/requests', { method: 'POST', csrf: true, body }),
        apiRequest(secondPage, '/requests', { method: 'POST', csrf: true, body }),
      ]);
      expect([left.status, right.status].sort()).toEqual([200, 201]);
      expect(left.body.id).toBe(right.body.id);
    } finally {
      await first.close();
      await second.close();
    }
  });

  test('UI30 cross-role browser sessions complete the request lifecycle', async ({
    browser,
    page,
  }) => {
    await signIn(page);
    const created = await createFixtureRequest(page, 'lifecycle');
    const triaged = await applyAction(page, created.id, 'TRIAGE', created.version);

    const coordinatorContext = await browser.newContext();
    const technicianContext = await browser.newContext();
    const coordinatorPage = await coordinatorContext.newPage();
    const technicianPage = await technicianContext.newPage();
    try {
      await signIn(coordinatorPage, coordinator);
      const technicians = await apiRequest(coordinatorPage, '/requests/technicians');
      const technicianId = technicians.body.find(
        (item: { email: string }) => item.email === technician,
      ).id as string;
      const assigned = await applyAction(coordinatorPage, created.id, 'ASSIGN', triaged.version, {
        technicianId,
      });

      await signIn(technicianPage, technician);
      const progressed = await applyAction(
        technicianPage,
        created.id,
        'PROGRESS',
        assigned.version,
        {
          note: 'Work started during final verification.',
        },
      );
      const resolved = await applyAction(
        technicianPage,
        created.id,
        'RESOLVE',
        progressed.version,
        {
          resolutionNotes: 'Resolved during final verification.',
        },
      );

      const closed = await applyAction(coordinatorPage, created.id, 'CLOSE', resolved.version);
      expect(closed.status).toBe('CLOSED');
      await coordinatorPage.goto(`/requests/${created.id}`);
      await expect(coordinatorPage.getByText('CLOSED', { exact: true })).toBeVisible();
      await expect(
        coordinatorPage.getByRole('heading', { name: 'Activity history' }),
      ).toBeVisible();
    } finally {
      await coordinatorContext.close();
      await technicianContext.close();
    }
  });
});
