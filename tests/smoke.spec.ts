import { test, expect } from '@playwright/test';
import { publicPages } from '../test-data/pages';
import { users, PASSWORD } from '../test-data/users';

// Smoke: fast checks that the site is up and its key pages work.
// Run only these with: npm run test:smoke

test.describe('Smoke', { tag: '@smoke' }, () => {
  test('health endpoint reports ok', async ({ request }) => {
    const response = await request.get('/health');
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  for (const { path, heading } of publicPages) {
    test(`${path} loads without errors`, async ({ page }) => {
      const errors: string[] = [];
      page.on('console', (msg) => {
        // Include the URL so a failure says which resource broke
        if (msg.type() === 'error') errors.push(`${msg.text()} ${msg.location().url}`.trim());
      });
      page.on('pageerror', (err) => errors.push(err.message));

      const response = await page.goto(path);

      expect(response?.status()).toBe(200);
      await expect(page).toHaveTitle(/Quillmate/);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
      expect(errors, 'console or page errors').toEqual([]);
    });
  }

  test('unknown page returns a 404 page', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  });

  test('logged-out visitor is sent to login from the app', async ({ page }) => {
    await page.goto('/app');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp/);
  });

  test('demo user can log in and reach the dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(users.free.email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Welcome back, ${users.free.name}`);
    await expect(page.getByTestId('current-plan')).toHaveText('Free plan');
  });
});
