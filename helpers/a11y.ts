import { expect, type Page, type TestInfo } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';

// WCAG 2.2 levels A and AA (which include 2.0 and 2.1)
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/**
 * Runs an axe-core scan on the current page, attaches the full results to the
 * test report, and fails with a readable list of violations if there are any.
 */
export async function expectNoA11yViolations(page: Page, testInfo: TestInfo, label: string) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  await testInfo.attach(`axe results: ${label}`, {
    body: JSON.stringify(results.violations, null, 2),
    contentType: 'application/json',
  });

  const summary = results.violations.map(
    (v) =>
      `[${v.impact}] ${v.id}: ${v.help}\n` +
      v.nodes.map((n) => `    at ${n.target.join(' ')}`).join('\n') +
      `\n    More info: ${v.helpUrl}`
  );

  expect(summary, `Accessibility violations on ${label}`).toEqual([]);
}
