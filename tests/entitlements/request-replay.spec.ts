import { test, expect, type Request } from '@playwright/test';
import { TIERS, PLAN_NAMES, features, hasAccess, authFile } from '../../test-data/entitlements';

// Entitlements, layer 3 of 3: request replay.
// Proves the SERVER enforces the plan, not just the UI.
//   1. Sign in with the lowest plan that includes the feature and use it for
//      real, capturing the exact API request the browser sends.
//   2. Replay that same request with each lower tier's session: it must be
//      rejected (403). Replay it with no session: it must be rejected (401).
//   3. Control: replay it with the original session. It must still succeed,
//      which proves the rejections come from gating, not a broken replay.

type Captured = { method: string; url: string; headers: Record<string, string>; body?: string };

async function captureRequest(request: Request): Promise<Captured> {
  const headers = { ...request.headers() };
  delete headers['cookie']; // the session comes from whichever tier replays it
  return { method: request.method(), url: request.url(), headers, body: request.postData() ?? undefined };
}

for (const feature of features.filter((f) => f.api)) {
  const api = feature.api!;

  test.describe(`${feature.label}: ${api.method} ${api.path}`, { tag: '@entitlements' }, () => {
    let captured: Captured;

    test.beforeAll(async ({ browser }) => {
      const context = await browser.newContext({ storageState: authFile(feature.minTier) });
      const page = await context.newPage();

      const requestSeen = page.waitForRequest(
        (r) => new URL(r.url()).pathname === api.path && r.method() === api.method
      );
      await page.goto(feature.page);
      if (feature.trigger) await page.getByRole('button', { name: feature.trigger }).click();

      captured = await captureRequest(await requestSeen);
      await context.close();
    });

    const lowerTiers = TIERS.filter((t) => !hasAccess(t, feature));

    for (const tier of lowerTiers) {
      test(`replayed with a ${PLAN_NAMES[tier]} session is rejected (403)`, async ({ playwright }) => {
        const context = await playwright.request.newContext({ storageState: authFile(tier) });
        const response = await context.fetch(captured.url, {
          method: captured.method,
          headers: captured.headers,
          data: captured.body,
        });

        expect(response.status(), `${PLAN_NAMES[tier]} user reached a ${PLAN_NAMES[feature.minTier]} API`).toBe(403);
        expect(await response.json()).toMatchObject({ requiredPlan: feature.minTier });
        await context.dispose();
      });
    }

    test('replayed with no session is rejected (401)', async ({ playwright }) => {
      const context = await playwright.request.newContext();
      const response = await context.fetch(captured.url, {
        method: captured.method,
        headers: captured.headers,
        data: captured.body,
      });
      expect(response.status()).toBe(401);
      await context.dispose();
    });

    test(`control: replayed with the ${PLAN_NAMES[feature.minTier]} session still succeeds`, async ({ playwright }) => {
      const context = await playwright.request.newContext({ storageState: authFile(feature.minTier) });
      const response = await context.fetch(captured.url, {
        method: captured.method,
        headers: captured.headers,
        data: captured.body,
      });
      expect(response.ok(), 'the replay itself works, so the 403s above are real gating').toBe(true);
      await context.dispose();
    });
  });
}
