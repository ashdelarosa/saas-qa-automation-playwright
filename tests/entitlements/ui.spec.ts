import { test, expect } from '@playwright/test';
import { TIERS, PLAN_NAMES, features, hasAccess, authFile } from '../../test-data/entitlements';

// Entitlements, layer 1 of 3: the UI.
// Each tier should see working links for features in its plan, and locked
// (non-clickable) items with the required plan badge for everything else.

for (const tier of TIERS) {
  test.describe(`${PLAN_NAMES[tier]} user: app menu`, { tag: '@entitlements' }, () => {
    test.use({ storageState: authFile(tier) });

    test.beforeEach(async ({ page }) => {
      await page.goto('/app');
      await expect(page.getByTestId('current-plan')).toHaveText(`${PLAN_NAMES[tier]} plan`);
    });

    for (const feature of features) {
      const menu = (page: import('@playwright/test').Page) => page.getByRole('navigation', { name: 'App' });

      if (hasAccess(tier, feature)) {
        test(`${feature.label} is available and opens`, async ({ page }) => {
          const link = menu(page).getByRole('link', { name: feature.label, exact: true });
          await expect(link).toBeVisible();

          await link.click();
          await expect(page).toHaveURL(feature.page);
          await expect(page.getByRole('heading', { level: 1 })).toHaveText(feature.heading);
        });
      } else {
        test(`${feature.label} is locked with a ${PLAN_NAMES[feature.minTier]} badge`, async ({ page }) => {
          await expect(menu(page).getByRole('link', { name: feature.label, exact: true })).toHaveCount(0);

          const locked = menu(page).locator(`[data-locked="true"][data-feature="${feature.label}"]`);
          await expect(locked).toBeVisible();
          await expect(locked.locator('.badge')).toHaveText(PLAN_NAMES[feature.minTier]);
        });
      }
    }
  });
}
