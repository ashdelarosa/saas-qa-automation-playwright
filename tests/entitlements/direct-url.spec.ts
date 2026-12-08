import { test, expect } from '@playwright/test';
import { TIERS, PLAN_NAMES, features, hasAccess, authFile } from '../../test-data/entitlements';

// Entitlements, layer 2 of 3: direct URL.
// Hiding a menu item is not protection. Typing a locked page's address
// straight into the browser must be refused by the server (403), and the
// page's content must not be shown.

for (const tier of TIERS) {
  test.describe(`${PLAN_NAMES[tier]} user: direct URL`, { tag: '@entitlements' }, () => {
    test.use({ storageState: authFile(tier) });

    for (const feature of features) {
      if (hasAccess(tier, feature)) {
        test(`${feature.page} opens`, async ({ page }) => {
          const response = await page.goto(feature.page);
          expect(response?.status()).toBe(200);
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(feature.heading);
        });
      } else {
        test(`${feature.page} is refused (needs ${PLAN_NAMES[feature.minTier]})`, async ({ page }) => {
          const response = await page.goto(feature.page);
          expect(response?.status()).toBe(403);
          await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upgrade required');
          await expect(page.getByTestId('upgrade-required')).toContainText(`${PLAN_NAMES[feature.minTier]} plan`);
          await expect(page.getByRole('heading', { name: feature.heading, exact: true })).toHaveCount(0);
        });
      }
    }
  });
}

test.describe('Logged-out visitor: direct URL', { tag: '@entitlements' }, () => {
  for (const feature of features) {
    test(`${feature.page} redirects to login`, async ({ page }) => {
      await page.goto(feature.page);
      await expect(page).toHaveURL(`/login?next=${encodeURIComponent(feature.page)}`);
    });
  }
});
