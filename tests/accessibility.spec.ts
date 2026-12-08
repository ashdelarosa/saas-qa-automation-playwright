import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from '../helpers/a11y';
import { publicPages } from '../test-data/pages';
import { features, authFile } from '../test-data/entitlements';

// Accessibility: automated WCAG 2.2 A/AA scans with axe-core, on every page
// and in the states users actually hit (form errors, login failure, upgrade wall).
// Automated scans catch only part of WCAG, so a few behaviours axe cannot
// judge (skip link, error announcements) are checked directly.

test.describe('Accessibility: public pages', { tag: '@a11y' }, () => {
  for (const { path } of publicPages) {
    test(`${path} has no WCAG A/AA violations`, async ({ page }, testInfo) => {
      await page.goto(path);
      await expectNoA11yViolations(page, testInfo, path);
    });
  }

  test('contact form in its error state has no violations', async ({ page }, testInfo) => {
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#name-error')).not.toBeEmpty();
    await expectNoA11yViolations(page, testInfo, '/contact (errors shown)');
  });

  test('login page after a failed login has no violations', async ({ page }, testInfo) => {
    await page.goto('/login?error=1');
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
    await expectNoA11yViolations(page, testInfo, '/login (error shown)');
  });
});

test.describe('Accessibility: app pages (Team user)', { tag: '@a11y' }, () => {
  test.use({ storageState: authFile('team') });

  for (const path of ['/app', ...features.map((f) => f.page)]) {
    test(`${path} has no WCAG A/AA violations`, async ({ page }, testInfo) => {
      await page.goto(path);
      await expectNoA11yViolations(page, testInfo, path);
    });
  }
});

test.describe('Accessibility: app pages (Free user)', { tag: '@a11y' }, () => {
  test.use({ storageState: authFile('free') });

  test('dashboard with locked menu items has no violations', async ({ page }, testInfo) => {
    await page.goto('/app');
    await expectNoA11yViolations(page, testInfo, '/app (Free)');
  });

  test('upgrade-required page has no violations', async ({ page }, testInfo) => {
    await page.goto('/app/reports');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upgrade required');
    await expectNoA11yViolations(page, testInfo, '/app/reports (upgrade wall)');
  });
});

test.describe('Accessibility: behaviour axe cannot judge', { tag: '@a11y' }, () => {
  test('skip link is the first thing keyboard users reach and jumps to the main content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const skipLink = page.getByRole('link', { name: 'Skip to content' });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();

    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });

  test('contact form errors are tied to their fields for screen readers', async ({ page }) => {
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();

    for (const field of ['Name', 'Email', 'Message']) {
      const input = page.getByLabel(field);
      await expect(input).toHaveAttribute('aria-invalid', 'true');
      // The error text must be part of the field's accessible description
      await expect(input).toHaveAccessibleDescription(/required|at least/);
    }
  });

  test('the form status message is announced', async ({ page }) => {
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('status')).toHaveText('');

    await page.getByLabel('Name').fill('Alex Tester');
    await page.getByLabel('Email').fill('alex@example.com');
    await page.getByLabel('Message').fill('Hello, this is an accessibility check.');
    await page.getByRole('button', { name: 'Send message' }).click();

    // role="status" is a live region, so screen readers read this out
    await expect(page.getByRole('status')).toContainText('Your message has been sent');
  });
});
