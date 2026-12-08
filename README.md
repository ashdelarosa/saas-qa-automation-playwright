# SaaS QA Automation with Playwright

[![Playwright tests](https://github.com/ashdelarosa/saas-qa-automation-playwright/actions/workflows/playwright.yml/badge.svg)](https://github.com/ashdelarosa/saas-qa-automation-playwright/actions/workflows/playwright.yml)

End-to-end QA automation for a subscription SaaS, written in Playwright + TypeScript and run against **Quillmate**, a small mock product bundled in this repo.

## About this project

This repo is a public, sanitized companion to pre-launch QA work I do on a confidential AI SaaS product. The real test suite stays private because it contains confidential product details.

Everything here (the product name, domain, routes, prices, accounts and defects) is **fictional**. The testing approach is the same one I use on the real engagement: what I check, how the tests are structured, and how known defects are tracked.

Quillmate is a fictional AI writing assistant with three tiers (Free, Plus, Team). It runs locally at `http://localhost:3100` and only exists while the tests or the mock server are running, so the suite has no dependency on any live product.

## Test coverage

| Area | What it proves | Status |
|---|---|---|
| Smoke | Key pages load and render without errors | ✅ Done |
| Security headers | Expected HTTP security headers are present on every route, server details are hidden, and the session cookie is HttpOnly and SameSite | ✅ Done |
| Entitlements (3 layers) | Paid features are gated in the UI, by direct URL, and on the server (request replay) | ✅ Done |
| Pricing consistency | Prices match across the pricing page, API, checkout and upgrade screen | ✅ Done |
| Contact form | Client- and server-side validation, plus a tracked known defect | ✅ Done |
| Accessibility | WCAG 2.2 A/AA scans with axe-core on every page and key states, plus keyboard and screen-reader checks axe cannot make | ✅ Done |
| Broken links | Same-site crawl of the public site and the signed-in app finds no broken links or missing assets | ✅ Done |
| CI | Full suite runs on every push, pull request and weekly via GitHub Actions | ✅ Done |

For the reasoning behind what is tested and how, see the [test strategy](docs/test-strategy.md).

## Entitlement matrix

One table in [`test-data/entitlements.ts`](test-data/entitlements.ts) defines which plan unlocks which feature. Every entitlement test is generated from it, so adding a feature or changing a plan means editing one row, not rewriting tests.

| Feature | Free | Plus | Team |
|---|:-:|:-:|:-:|
| Projects | ✅ | ✅ | ✅ |
| Billing | ✅ | ✅ | ✅ |
| Reports and CSV export | 🔒 | ✅ | ✅ |
| Team | 🔒 | 🔒 | ✅ |
| API keys | 🔒 | 🔒 | ✅ |

Each feature is tested in three layers, because a feature hidden in the menu is not the same as a feature that is actually protected:

1. **UI**: each tier sees working links for its features, and locked items with the required plan badge for the rest.
2. **Direct URL**: opening a locked page's address directly is refused with a 403 and shows no content. Logged-out visitors are sent to login.
3. **Request replay**: the test signs in on the lowest plan that includes a feature, uses it for real, and captures the exact API request the browser sends. It replays that request with each lower tier's session (must get 403) and with no session (must get 401). A control replay with the original session must still succeed, which proves the rejections come from gating, not from a broken replay.

Why all three: if the server stopped checking plans on its APIs but the menu and pages stayed locked, layers 1 and 2 would still pass. Only layer 3 would catch it, because it is the only layer that goes around the UI the way an attacker would.

## Pricing consistency

A customer must see the same price everywhere, and be charged that price. The plans API is treated as the source of truth, and every place that shows or charges a price is compared against it:

| Where the price appears | Checked against the API |
|---|---|
| Public pricing page | Plan name and monthly price, for every plan |
| In-app upgrade screen (Billing) | Every upgrade offered to Free and Plus users |
| Checkout preview | Monthly price, currency and amount charged today |

If someone updates a price in one place but not another (for example the API says $14 but the pricing page still says $12), the test names the plan and both values.

## Accessibility

Every public and app page is scanned with [axe-core](https://github.com/dequelabs/axe-core) against WCAG 2.2 levels A and AA, including the states users actually run into: the contact form showing errors, a failed login, a Free user's locked menu, and the upgrade-required page.

Automated scans only catch part of WCAG, so a few behaviours are checked directly:

- The skip link is the first thing a keyboard user reaches, and it jumps to the main content.
- Form errors are part of each field's accessible description, so screen readers read them with the field.
- The form's status message sits in a live region, so it is announced when it changes.

A failing scan lists each violation with its severity, the rule, the exact elements, and a link to the fix guidance. The full axe results are attached to each test in the HTML report.

## Broken-link crawl

The crawler starts at the homepage (logged out) and at the dashboard (logged in as a Team user, who can open every app page). It follows every same-site link and asset: pages, stylesheets, scripts and icons. Each URL is requested once, and anything returning 400 or above fails the test with the pages that link to it, for example:

```
404 /docs/projects (linked from /features)
```

Links to other sites are listed but not requested, so the crawl never depends on the outside world. The full list of checked URLs and their status codes is attached to the HTML report.

## Fault switches: proving the tests catch bugs

A passing suite only means something if it fails when the product breaks. Quillmate has built-in fault switches that break it on purpose, one per test area. Each command starts Quillmate with one fault switched on and runs the matching tests, which **should fail**:

| Command | What breaks | Expected result |
|---|---|---|
| `npm run fault:gating` | Paid APIs stop checking the plan, but the menu and pages stay locked | Only the 5 request-replay tests fail; UI and direct-URL tests still pass |
| `npm run fault:price-drift` | The plans API raises Plus to $14; the pricing page still says $12 | 1 fails: "pricing page shows $12, API says $14" |
| `npm run fault:headers` | Content-Security-Policy and X-Frame-Options are dropped | 9 fail, naming each missing header |
| `npm run fault:contrast` | Locked menu items turn pale grey | 2 fail with `[serious] color-contrast` |
| `npm run fault:broken-link` | The Features page links to a page that does not exist | 1 fails: `404 /docs/projects (linked from /features)` |
| `npm run fault:contact-fixed` | Known defect QM-001 is fixed | 3 fail with "Expected to fail, but passed", the signal to remove the marker |

Stop any Quillmate you started yourself with `npm run mock` before running these, so Playwright starts a fresh one with the fault switched on.

## Continuous integration

[GitHub Actions](.github/workflows/playwright.yml) runs the full suite on every push and pull request to `main`, once a week to catch problems from dependency updates, and on demand from the Actions tab. Each run:

1. Installs the exact dependency versions from `package-lock.json`
2. Type-checks the test code
3. Installs Chromium and runs every test against a fresh Quillmate instance
4. Uploads the HTML report as a downloadable artifact (kept for 30 days), even when tests fail

The badge at the top of this page shows the result of the latest run on `main`.

## Sanitization guard

This repo mirrors work on a confidential product, so nothing identifying it may ever be committed. A guard checks for confidential terms (the real product name, domain, routes, prices and emails) using a private list that never enters the repo:

- **Locally**, the terms live in a `.denylist` file in the repo root, one per line, which git ignores. Git hooks in [`.githooks/`](.githooks) run on every commit, including commits made from an editor's Source Control button, and **block the commit** if a staged file, a file name or the commit message contains a term. `npm install` switches the hooks on.
- **In CI**, the same terms are stored as the `DENYLIST` repository secret, and every run scans all files and the full commit history. CI logs show only the term's number, never the term itself.
- **On demand**, `npm run sanitize-check` scans every file in the repo and every commit message.

Anyone who clones the repo has no denylist, so the guard simply reports that there is nothing to check and never gets in the way.

## Known defects

Open defects stay visible in the suite instead of being skipped or deleted.

| ID | Area | Summary | Status | Tracked by |
|---|---|---|---|---|
| QM-001 | Contact API | The server accepts invalid email formats when the browser's form validation is bypassed | Open | 3 tests in [`contact-form.spec.ts`](tests/contact-form.spec.ts) marked `test.fail()` |

How the pattern works:

- A test for a known defect still runs on every build. It is marked `test.fail()` and annotated with the defect ID.
- While the bug exists, the test fails as expected, so CI stays green. In the test list these show ✘ but are counted as passed.
- When the bug is fixed, the test reports **"Expected to fail, but passed"** and the build goes red. That is the signal to remove the marker and close the defect. A fix can never go unnoticed, and a known bug can never hide behind a skipped test.

## Getting started

Requirements: [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npx playwright install chromium
```

### Run the Quillmate mock site

```bash
npm run mock
```

Open `http://localhost:3100` in your browser. Press `Ctrl + C` in the terminal to stop it.

Demo accounts (password: `demo-password`, set in `.env.example`):

| Account | Plan | Can access |
|---|---|---|
| `free@quillmate.example` | Free ($0) | Dashboard, Projects, Billing |
| `plus@quillmate.example` | Plus ($12) | Free features, plus Reports and CSV export |
| `team@quillmate.example` | Team ($29) | Plus features, plus Team and API keys |

### Run the tests

You don't need to start the mock first: Playwright starts Quillmate automatically, runs the tests, and stops it afterwards.

```bash
npm test              # full suite
npm run test:smoke    # smoke tests only (tagged @smoke)
npm run test:security # security header tests only (tagged @security)
npm run test:entitlements # entitlement tests only (tagged @entitlements)
npm run test:pricing  # pricing consistency tests only (tagged @pricing)
npm run test:contact  # contact form tests only (tagged @contact)
npm run test:a11y     # accessibility tests only (tagged @a11y)
npm run test:links    # broken-link crawl only (tagged @links)
npm run test:headed   # watch the browser while tests run
npm run report        # open the last HTML report
npm run sanitize-check # scan for confidential terms (needs a private .denylist)
```

The mock includes one **planted defect** for the test suite to track: the contact endpoint does not validate the email format on the server (`QM-001`).

## Project structure

```
.
├── .github/workflows/  # CI: runs the suite on GitHub Actions
├── mock-target/        # Quillmate: the fictional product under test
│   ├── server.js       # routes, login, tier gating, security headers, APIs, fault switches
│   ├── data/           # plans (prices) and demo users
│   └── public/         # static marketing pages, styles and scripts
├── tests/              # Playwright test specs
│   ├── auth.setup.ts   # logs in once per tier and saves the sessions
│   ├── entitlements/
│   │   ├── ui.spec.ts            # layer 1
│   │   ├── direct-url.spec.ts    # layer 2
│   │   └── request-replay.spec.ts # layer 3
│   ├── smoke.spec.ts
│   ├── security-headers.spec.ts
│   ├── pricing-consistency.spec.ts
│   ├── contact-form.spec.ts
│   ├── accessibility.spec.ts
│   └── broken-links.spec.ts
├── .githooks/          # pre-commit and commit-msg hooks for the sanitization guard
├── scripts/            # sanitize-check.js
├── helpers/            # shared test helpers (axe scan, link crawler)
├── docs/
│   └── test-strategy.md  # scope, risks, approach, design techniques
├── test-data/          # shared test data: pages, users, header policy, entitlement matrix, contact cases
├── playwright.config.ts
├── package.json        # scripts and dependencies
├── tsconfig.json       # TypeScript settings for the tests
└── .env.example        # optional overrides (port, base URL, demo password)
```

## Tooling

Playwright, TypeScript, axe-core, Express and GitHub Actions, all free and open source. Test design, test data and defect analysis are my own. I used AI assistance (Claude) to help write code; I review, run and maintain everything in this repo.

## License

[MIT](LICENSE)
