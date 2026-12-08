import { test, expect } from '@playwright/test';
import { requiredHeaders, forbiddenHeaders, routesToCheck } from '../test-data/security-headers';
import { users, PASSWORD } from '../test-data/users';

// Security headers: every response must carry the agreed headers,
// including redirects, API responses and error pages.
// Soft assertions report every missing or wrong header in one run.

test.describe('Security headers', { tag: '@security' }, () => {
  for (const route of routesToCheck) {
    test(`${route} sends the required security headers`, async ({ request }) => {
      const response = await request.get(route, { maxRedirects: 0 });
      const headers = response.headers();

      for (const rule of requiredHeaders) {
        const value = headers[rule.header];
        expect
          .soft(rule.check(value), `${rule.header}: expected ${rule.expected}, got "${value ?? 'missing'}" (${rule.why})`)
          .toBe(true);
      }

      for (const name of forbiddenHeaders) {
        expect.soft(headers[name], `${name} should not be sent (reveals server details)`).toBeUndefined();
      }
    });
  }

  test('signed-in app pages send the required security headers', async ({ request }) => {
    await request.post('/api/login', { data: { email: users.plus.email, password: PASSWORD } });
    const response = await request.get('/app/reports');
    expect(response.status()).toBe(200);

    const headers = response.headers();
    for (const rule of requiredHeaders) {
      expect.soft(rule.check(headers[rule.header]), `${rule.header}: expected ${rule.expected}`).toBe(true);
    }
  });

  test('session cookie is HttpOnly and SameSite', async ({ request }) => {
    const response = await request.post('/api/login', {
      data: { email: users.free.email, password: PASSWORD },
    });
    expect(response.status()).toBe(200);

    const cookie = response.headersArray().find((h) => h.name.toLowerCase() === 'set-cookie')?.value ?? '';
    expect(cookie, 'login should set a session cookie').toContain('qm_session=');
    expect.soft(cookie, 'HttpOnly stops page scripts reading the session').toMatch(/;\s*HttpOnly/i);
    expect.soft(cookie, 'SameSite limits cross-site request forgery').toMatch(/;\s*SameSite=(Lax|Strict)/i);
  });
});
