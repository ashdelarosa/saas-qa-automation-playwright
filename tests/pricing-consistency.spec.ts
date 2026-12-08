import { test, expect } from '@playwright/test';
import { TIERS, PLAN_NAMES, authFile } from '../test-data/entitlements';
import type { Tier } from '../test-data/users';

// Pricing consistency: a customer must see the same price everywhere.
// The plans API is treated as the source of truth, and every place that
// shows or charges a price is compared against it:
//   - the public pricing page
//   - the in-app upgrade screen (Billing)
//   - the checkout preview (what the customer would actually be charged)

type Plan = { id: Tier; name: string; priceMonthly: number; currency: string };

// "$12/month" -> 12
function parsePrice(text: string | null): number {
  const match = /\$(\d+(?:\.\d{1,2})?)\s*\/\s*month/.exec(text ?? '');
  if (!match) throw new Error(`Could not read a monthly price from "${text}"`);
  return Number(match[1]);
}

test.describe('Pricing consistency', { tag: '@pricing' }, () => {
  let plans: Plan[];

  test.beforeAll(async ({ request }) => {
    const response = await request.get('/api/plans');
    expect(response.status()).toBe(200);
    plans = await response.json();
  });

  const planFor = (tier: Tier) => plans.find((p) => p.id === tier)!;

  test('plans API lists Free, Plus and Team in USD, cheapest first', async () => {
    expect(plans.map((p) => p.id)).toEqual(TIERS);
    for (const plan of plans) {
      expect(plan.currency, `${plan.id} currency`).toBe('USD');
      expect(plan.priceMonthly, `${plan.id} price`).toBeGreaterThanOrEqual(0);
    }
    const prices = plans.map((p) => p.priceMonthly);
    expect(prices, 'plans should be ordered by price').toEqual([...prices].sort((a, b) => a - b));
  });

  for (const tier of TIERS) {
    test(`pricing page matches the API for ${PLAN_NAMES[tier]}`, async ({ page }) => {
      await page.goto('/pricing');
      const card = page.locator(`[data-plan="${tier}"]`);

      await expect(card.getByRole('heading', { level: 2 })).toHaveText(planFor(tier).name);
      const shown = parsePrice(await page.getByTestId(`price-${tier}`).textContent());
      expect(shown, `pricing page shows $${shown}, API says $${planFor(tier).priceMonthly}`).toBe(
        planFor(tier).priceMonthly
      );
    });
  }

  for (const tier of TIERS) {
    test(`checkout preview charges the API price for ${PLAN_NAMES[tier]}`, async ({ playwright }) => {
      const context = await playwright.request.newContext({ storageState: authFile('free') });
      const response = await context.get(`/api/checkout/preview?plan=${tier}`);
      expect(response.status()).toBe(200);

      const preview = await response.json();
      expect(preview.priceMonthly, 'checkout price').toBe(planFor(tier).priceMonthly);
      expect(preview.totalDueToday, 'amount charged today').toBe(planFor(tier).priceMonthly);
      expect(preview.currency).toBe(planFor(tier).currency);
      await context.dispose();
    });
  }

  // The upgrade screen only lists plans above the user's own
  const upgradeViews: { viewer: Tier; offers: Tier[] }[] = [
    { viewer: 'free', offers: ['plus', 'team'] },
    { viewer: 'plus', offers: ['team'] },
  ];

  for (const { viewer, offers } of upgradeViews) {
    test.describe(`${PLAN_NAMES[viewer]} user: upgrade screen`, () => {
      test.use({ storageState: authFile(viewer) });

      test(`offers ${offers.map((t) => PLAN_NAMES[t]).join(' and ')} at the API prices`, async ({ page }) => {
        await page.goto('/app/billing');
        await expect(page.locator('.upgrade-option')).toHaveCount(offers.length);

        for (const tier of offers) {
          const shown = parsePrice(await page.getByTestId(`upgrade-price-${tier}`).textContent());
          expect.soft(shown, `upgrade screen shows $${shown} for ${PLAN_NAMES[tier]}`).toBe(planFor(tier).priceMonthly);
        }
      });
    });
  }

  test('checkout preview rejects an unknown plan', async ({ playwright }) => {
    const context = await playwright.request.newContext({ storageState: authFile('free') });
    const response = await context.get('/api/checkout/preview?plan=enterprise');
    expect(response.status()).toBe(400);
    await context.dispose();
  });
});
