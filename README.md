# SaaS QA Automation with Playwright

End-to-end QA automation for a subscription SaaS, written in Playwright + TypeScript and run against **Quillmate**, a small mock product bundled in this repo.

## About this project

This repo is a public, sanitized companion to pre-launch QA work I do on a confidential AI SaaS product. The real test suite stays private because it contains confidential product details.

Everything here (the product name, domain, routes, prices, accounts and defects) is **fictional**. The testing approach is the same one I use on the real engagement: what I check, how the tests are structured, and how known defects are tracked.

Quillmate is a fictional AI writing assistant with three tiers (Free, Plus, Team). It runs locally at `http://localhost:3100` and only exists while the tests or the mock server are running, so the suite has no dependency on any live product.

## Test coverage

| Area | What it proves | Status |
|---|---|---|
| Smoke | Key pages load and render without errors | Planned |
| Security headers | Expected HTTP security headers are present on every route | Planned |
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

## Project structure

```
.
├── package.json        # scripts and dependencies
├── tsconfig.json       # TypeScript settings for the tests
└── .env.example        # optional overrides (port, base URL, demo password)
```

## Tooling

Playwright, TypeScript, axe-core, Express and GitHub Actions, all free and open source. Test design, test data and defect analysis are my own. I used AI assistance (Claude) to help write code; I review, run and maintain everything in this repo.

## License

[MIT](LICENSE)
