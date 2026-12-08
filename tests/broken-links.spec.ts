import { test, expect } from '@playwright/test';
import { crawl, formatCrawl } from '../helpers/crawler';
import { authFile } from '../test-data/entitlements';

// Broken links: crawls the site the way a visitor (or search engine) would,
// following every same-site link and asset, and fails on anything that
// returns 400 or above. Each broken URL is reported with the pages that
// link to it, so the fix is obvious.

test.describe('Broken links', { tag: '@links' }, () => {
  test('public site has no broken links or assets', async ({ request, baseURL }, testInfo) => {
    const result = await crawl(request, baseURL!, ['/']);
    await testInfo.attach('crawl summary', { body: formatCrawl(result), contentType: 'text/plain' });

    expect(result.checked.size, 'crawl should reach every public page').toBeGreaterThanOrEqual(8);
    expect(
      result.broken.map((b) => `${b.status} ${b.url} (linked from ${b.foundOn.join(', ')})`),
      'broken links'
    ).toEqual([]);
  });

  test('signed-in app has no broken links or assets', async ({ playwright, baseURL }, testInfo) => {
    // Team user: every app page is open to them, so any error is a real broken link
    const request = await playwright.request.newContext({ baseURL, storageState: authFile('team') });
    const result = await crawl(request, baseURL!, ['/app']);
    await testInfo.attach('crawl summary', { body: formatCrawl(result), contentType: 'text/plain' });

    expect(result.checked.size, 'crawl should reach every app page').toBeGreaterThanOrEqual(6);
    expect(
      result.broken.map((b) => `${b.status} ${b.url} (linked from ${b.foundOn.join(', ')})`),
      'broken links'
    ).toEqual([]);
    await request.dispose();
  });
});
