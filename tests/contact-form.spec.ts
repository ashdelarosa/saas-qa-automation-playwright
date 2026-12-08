import { test, expect } from '@playwright/test';
import { validMessage, invalidEmails, KNOWN_DEFECTS } from '../test-data/contact';

// Contact form: validated in two places.
//   - In the browser (what a normal visitor sees)
//   - On the server (what protects the system when the browser checks are bypassed)
// Both must enforce the same rules.

test.describe('Contact form: in the browser', { tag: '@contact' }, () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/contact');
  });

  test('empty form shows an error for every field and sends nothing', async ({ page }) => {
    let requestSent = false;
    page.on('request', (r) => {
      if (r.url().endsWith('/api/contact')) requestSent = true;
    });

    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.locator('#name-error')).toHaveText('Name is required');
    await expect(page.locator('#email-error')).toHaveText('Email is required');
    await expect(page.locator('#message-error')).toHaveText('Message must be at least 10 characters');
    for (const field of ['Name', 'Email', 'Message']) {
      await expect(page.getByLabel(field), `${field} should be marked invalid for screen readers`).toHaveAttribute(
        'aria-invalid',
        'true'
      );
    }
    expect(requestSent, 'an invalid form must not reach the server').toBe(false);
  });

  for (const email of invalidEmails) {
    test(`rejects the invalid email "${email}"`, async ({ page }) => {
      await page.getByLabel('Name').fill(validMessage.name);
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Message').fill(validMessage.message);
      await page.getByRole('button', { name: 'Send message' }).click();

      await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
    });
  }

  test('rejects a message under 10 characters', async ({ page }) => {
    await page.getByLabel('Name').fill(validMessage.name);
    await page.getByLabel('Email').fill(validMessage.email);
    await page.getByLabel('Message').fill('Too short');
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.locator('#message-error')).toHaveText('Message must be at least 10 characters');
  });

  test('errors clear once the field is fixed', async ({ page }) => {
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.locator('#name-error')).toHaveText('Name is required');

    await page.getByLabel('Name').fill(validMessage.name);
    await page.getByRole('button', { name: 'Send message' }).click();

    await expect(page.locator('#name-error')).toBeEmpty();
    await expect(page.getByLabel('Name')).not.toHaveAttribute('aria-invalid');
  });

  test('valid message is sent and the form resets', async ({ page }) => {
    await page.getByLabel('Name').fill(validMessage.name);
    await page.getByLabel('Email').fill(validMessage.email);
    await page.getByLabel('Message').fill(validMessage.message);

    const requestSent = page.waitForRequest((r) => r.url().endsWith('/api/contact') && r.method() === 'POST');
    await page.getByRole('button', { name: 'Send message' }).click();

    expect((await requestSent).postDataJSON()).toEqual(validMessage);
    await expect(page.getByRole('status')).toContainText('Your message has been sent');
    await expect(page.getByLabel('Name')).toHaveValue('');
  });
});

test.describe('Contact form: on the server (form bypassed)', { tag: '@contact' }, () => {
  test('accepts a valid message and returns a ticket', async ({ request }) => {
    const response = await request.post('/api/contact', { data: validMessage });
    expect(response.status()).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, ticketId: expect.stringMatching(/^QM-T-/) });
  });

  test('rejects an empty submission with an error per field', async ({ request }) => {
    const response = await request.post('/api/contact', { data: {} });
    expect(response.status()).toBe(400);
    expect(Object.keys((await response.json()).errors).sort()).toEqual(['email', 'message', 'name']);
  });

  test('rejects whitespace-only fields', async ({ request }) => {
    const response = await request.post('/api/contact', {
      data: { name: '   ', email: validMessage.email, message: '          ' },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).errors).toMatchObject({ name: expect.any(String), message: expect.any(String) });
  });

  // Boundary values: the message must be 10 to 2000 characters, so test both edges
  for (const length of [10, 2000]) {
    test(`accepts a message of exactly ${length} characters`, async ({ request }) => {
      const response = await request.post('/api/contact', {
        data: { ...validMessage, message: 'a'.repeat(length) },
      });
      expect(response.status()).toBe(200);
    });
  }

  test('rejects a message of 9 characters', async ({ request }) => {
    const response = await request.post('/api/contact', { data: { ...validMessage, message: 'a'.repeat(9) } });
    expect(response.status()).toBe(400);
  });

  test('rejects a message over 2000 characters', async ({ request }) => {
    const response = await request.post('/api/contact', {
      data: { ...validMessage, message: 'a'.repeat(2001) },
    });
    expect(response.status()).toBe(400);
    expect((await response.json()).errors.message).toContain('2000');
  });

  // Known defect: the server does not check the email format.
  // test.fail() keeps CI green while the bug is open, but the test still runs:
  // once QM-001 is fixed it will report "expected to fail, but passed",
  // which is the signal to remove the marker.
  for (const email of invalidEmails) {
    test(
      `rejects the invalid email "${email}"`,
      { annotation: { type: 'known defect', description: `QM-001: ${KNOWN_DEFECTS['QM-001']}` } },
      async ({ request }) => {
        test.fail(true, 'Known defect QM-001');

        const response = await request.post('/api/contact', { data: { ...validMessage, email } });
        expect(response.status(), `server accepted "${email}"`).toBe(400);
      }
    );
  }
});
