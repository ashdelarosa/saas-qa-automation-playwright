# SaaS QA Automation with Playwright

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
| Entitlements (3 layers) | Paid features are gated in the UI, by direct URL, and on the server (request replay) | Planned |
| Pricing consistency | Prices match across the pricing page, API, checkout and upgrade screen | Planned |
| Contact form | Client- and server-side validation, plus a tracked known defect | Planned |
| Accessibility | WCAG 2.1 A/AA scan with axe-core | Planned |
| Broken links | Same-site crawl finds no broken links | Planned |
| CI | Full suite runs on every push via GitHub Actions | Planned |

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
npm run test:headed   # watch the browser while tests run
npm run report        # open the last HTML report
```

The mock includes one **planted defect** for the test suite to track: the contact endpoint does not validate the email format on the server (`QM-001`).

## Project structure

```
.
├── mock-target/        # Quillmate: the fictional product under test
│   ├── server.js       # routes, login, tier gating, security headers, APIs
│   ├── data/           # plans (prices) and demo users
│   └── public/         # static marketing pages, styles and scripts
├── tests/              # Playwright test specs
│   ├── smoke.spec.ts
│   └── security-headers.spec.ts
├── test-data/          # shared test data: pages, demo users, header policy
├── playwright.config.ts
├── package.json        # scripts and dependencies
├── tsconfig.json       # TypeScript settings for the tests
└── .env.example        # optional overrides (port, base URL, demo password)
```

## Tooling

Playwright, TypeScript, axe-core, Express and GitHub Actions, all free and open source. Test design, test data and defect analysis are my own. I used AI assistance (Claude) to help write code; I review, run and maintain everything in this repo.

## License

[MIT](LICENSE)
