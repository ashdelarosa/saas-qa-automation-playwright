// Contact form test data.

export const validMessage = {
  name: 'Alex Tester',
  email: 'alex@example.com',
  message: 'Hello, I would like to know more about the Team plan.',
};

// Emails that must be rejected, both in the browser and on the server
export const invalidEmails = ['not-an-email', 'missing-domain@', 'spaces in@example.com'];

// Known defects the suite tracks instead of hiding.
// Tests for these are marked test.fail(): they pass while the bug exists,
// and turn red as soon as it is fixed, as a reminder to remove the marker.
export const KNOWN_DEFECTS = {
  'QM-001': 'Contact API accepts invalid email formats when the form validation is bypassed',
} as const;
