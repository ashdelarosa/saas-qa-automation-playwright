# Test strategy

How the Quillmate suite is designed, and why. The same approach is used on the confidential product this repo mirrors.

## Scope

**In scope:** the risks a pre-launch subscription SaaS most needs covered before real customers arrive.

| Risk | Impact if missed | Covered by |
|---|---|---|
| Paid features reachable on a lower plan | Lost revenue; customers get paid features free | Entitlements (3 layers) |
| Prices that disagree between pages, upgrade screen and checkout | Customer is charged a different price than advertised | Pricing consistency |
| Missing security headers, readable session cookie | XSS, clickjacking, session theft | Security headers |
| Contact requests lost or junk accepted | Lost leads; bad data in the support queue | Contact form |
| Pages unusable with a keyboard or screen reader | Excludes users; legal exposure | Accessibility |
| Dead links and missing assets | Broken journeys; poor first impression | Broken-link crawl |
| Site not starting or key pages erroring | Nothing else matters | Smoke |

**Out of scope:** load and performance, real payment processing, email delivery, and cross-browser runs (Chromium only for now; Firefox and WebKit are one config line each to add).

## Approach

- **Risk-based priority.** Revenue and security risks (entitlements, pricing, headers) get the deepest coverage. Cosmetic issues are left to exploratory testing.
- **Test at the layer where the rule is enforced.** The UI is never trusted alone: entitlements are checked through the menu, by direct URL, and by replaying API requests; the contact form is checked in the browser and on the server with the form bypassed.
- **One source of truth per rule.** The entitlement matrix and the plans API drive their tests, so a change to a plan is one edit, not a hunt through test files.
- **Positive controls.** Wherever a test expects a rejection, a matching test proves the same request succeeds for someone allowed to make it. Otherwise a 403 might mean the test itself is broken.
- **Prove the tests catch bugs.** Each area has a fault switch that breaks Quillmate on purpose (see the README). The matching tests must go red, and only those.

## Test design techniques

- **Decision table:** the entitlement matrix (3 plans × 5 features) generates every allow/deny case.
- **Equivalence partitioning:** invalid emails are grouped by how they are wrong (no `@`, no domain, contains spaces), with one case per group.
- **Boundary value analysis:** the contact message must be 10 to 2000 characters; the tests send 9, 10, 2000 and 2001.
- **State coverage for accessibility:** pages are scanned in the states users hit (form errors, failed login, locked menu, upgrade wall), not just on first load.

## Defects

- Defects get an ID (`QM-001`) and stay visible in the suite.
- A known, unfixed defect is covered by a test marked `test.fail()` with a "known defect" annotation. CI stays green while the bug is open, and turns red as soon as it is fixed, as a reminder to close the defect and remove the marker.
- Tests are never skipped or deleted to make a build pass.

## Environments and data

- Tests run against Quillmate, started fresh by Playwright for every run, so results never depend on a shared environment.
- Three seeded accounts (Free, Plus, Team) with a shared test password. Each logs in once per run through the real login form, and the session is reused.

## Entry and exit criteria

- **Entry:** the mock starts and `/health` responds; the code type-checks.
- **Exit (every push):** all tests pass in CI, with known defects tracked as expected failures, and the HTML report is uploaded for review.
