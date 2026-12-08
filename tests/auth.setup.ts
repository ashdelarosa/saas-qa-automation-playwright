import { test as setup, expect } from '@playwright/test';
import { users, PASSWORD } from '../test-data/users';
import { TIERS, PLAN_NAMES, authFile } from '../test-data/entitlements';

// Logs in once per tier through the real login form and saves the session,
// so entitlement tests start already signed in as Free, Plus or Team.

for (const tier of TIERS) {
  setup(`log in as ${tier}`, async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(users[tier].email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in' }).click();

    await expect(page.getByTestId('current-plan')).toHaveText(`${PLAN_NAMES[tier]} plan`);
    await page.context().storageState({ path: authFile(tier) });
  });
}
