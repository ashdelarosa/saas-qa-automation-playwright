// Security header policy: what every response from the site must send.
// Each rule is a small check so a failure says exactly what is wrong.

export type HeaderRule = {
  header: string;
  why: string;
  check: (value: string | undefined) => boolean;
  expected: string;
};

const ONE_HUNDRED_EIGHTY_DAYS = 180 * 24 * 60 * 60;

export const requiredHeaders: HeaderRule[] = [
  {
    header: 'content-security-policy',
    why: 'Limits where scripts, styles and frames can load from (XSS defence)',
    expected: "default-src 'self', frame-ancestors 'none', no 'unsafe-inline' scripts",
    check: (v) =>
      !!v &&
      v.includes("default-src 'self'") &&
      v.includes("frame-ancestors 'none'") &&
      !/script-src[^;]*'unsafe-inline'/.test(v),
  },
  {
    header: 'strict-transport-security',
    why: 'Forces HTTPS on return visits (ignored by browsers over plain HTTP, but must be configured)',
    expected: 'max-age of at least 180 days, with includeSubDomains',
    check: (v) => {
      const maxAge = Number(/max-age=(\d+)/.exec(v ?? '')?.[1] ?? 0);
      return maxAge >= ONE_HUNDRED_EIGHTY_DAYS && /includesubdomains/i.test(v ?? '');
    },
  },
  {
    header: 'x-content-type-options',
    why: 'Stops browsers guessing file types (MIME sniffing)',
    expected: 'nosniff',
    check: (v) => v === 'nosniff',
  },
  {
    header: 'x-frame-options',
    why: 'Blocks the site being framed by other sites (clickjacking)',
    expected: 'DENY or SAMEORIGIN',
    check: (v) => v === 'DENY' || v === 'SAMEORIGIN',
  },
  {
    header: 'referrer-policy',
    why: 'Stops full URLs leaking to other sites',
    expected: 'strict-origin-when-cross-origin, strict-origin, same-origin or no-referrer',
    check: (v) => ['strict-origin-when-cross-origin', 'strict-origin', 'same-origin', 'no-referrer'].includes(v ?? ''),
  },
  {
    header: 'permissions-policy',
    why: 'Turns off browser features the site does not use (camera, microphone, location)',
    expected: 'present, disabling camera, microphone and geolocation',
    check: (v) => !!v && ['camera=()', 'microphone=()', 'geolocation=()'].every((f) => v.includes(f)),
  },
];

// Headers that must NOT be sent because they reveal server details.
export const forbiddenHeaders = ['x-powered-by', 'server'];

// A mix of response types: static pages, a redirect, app pages, APIs, a 404.
export const routesToCheck = [
  '/',
  '/pricing',
  '/contact',
  '/login',
  '/app', // logged out: redirect to login
  '/api/plans',
  '/health',
  '/this-page-does-not-exist',
];
