// Quillmate mock target
// ---------------------
// A small fictional SaaS used as the system under test. It is deliberately
// simple: static marketing pages, cookie login, three tiers, server-side
// feature gating, a pricing API and a contact endpoint.
//
// Start it with:  npm run mock   ->  http://localhost:3100

const fs = require('fs');
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');

const plans = require('./data/plans.json');
const users = require('./data/users.json');

const PORT = Number(process.env.PORT) || 3100;
const PASSWORD = process.env.MOCK_PASSWORD || 'demo-password';
const COOKIE = 'qm_session';
const TIER_RANK = { free: 0, plus: 1, team: 2 };

// ---------------------------------------------------------------------------
// Fault switches: deliberately break Quillmate to prove the tests catch it
// ---------------------------------------------------------------------------
// Start the mock with MOCK_FAULTS set to one or more of these (comma-separated):
//   gating         paid APIs stop checking the plan (menu and pages stay locked)
//   price-drift    the plans API raises Plus to $14; the pricing page still says $12
//   headers        drops Content-Security-Policy and X-Frame-Options
//   contrast       locked menu items become pale grey (fails WCAG contrast)
//   broken-link    the Features page gains a link to a page that does not exist
//   contact-fixed  fixes known defect QM-001 (server now validates email format)
const KNOWN_FAULTS = ['gating', 'price-drift', 'headers', 'contrast', 'broken-link', 'contact-fixed'];
const FAULTS = new Set(
  (process.env.MOCK_FAULTS || '')
    .split(',')
    .map((f) => f.trim())
    .filter(Boolean)
);
for (const fault of FAULTS) {
  if (!KNOWN_FAULTS.includes(fault)) {
    console.error(`Unknown fault "${fault}". Known faults: ${KNOWN_FAULTS.join(', ')}`);
    process.exit(1);
  }
}
if (FAULTS.has('price-drift')) plans.find((p) => p.id === 'plus').priceMonthly = 14;

const app = express();
app.disable('x-powered-by');
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser('quillmate-demo-cookie-secret'));

// ---------------------------------------------------------------------------
// Security headers: sent on every response
// ---------------------------------------------------------------------------
app.use((req, res, next) => {
  const headers = {
    'Content-Security-Policy':
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; " +
      "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
  if (FAULTS.has('headers')) {
    delete headers['Content-Security-Policy'];
    delete headers['X-Frame-Options'];
  }
  res.set(headers);
  next();
});

// ---------------------------------------------------------------------------
// Sessions: a signed cookie holding the user's email
// ---------------------------------------------------------------------------
function currentUser(req) {
  const email = req.signedCookies[COOKIE];
  return users.find((u) => u.email === email) || null;
}

// Pages: send logged-out visitors to the login page
function requireLoginPage(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  req.user = user;
  next();
}

// API: logged-out callers get 401
function requireLoginApi(req, res, next) {
  const user = currentUser(req);
  if (!user) return res.status(401).json({ error: 'Not signed in' });
  req.user = user;
  next();
}

// Server-side gating: blocks users below the required tier, whatever the UI shows
function requireTier(minTier) {
  return (req, res, next) => {
    if (TIER_RANK[req.user.tier] >= TIER_RANK[minTier]) return next();
    if (FAULTS.has('gating') && req.originalUrl.startsWith('/api/')) return next();
    const plan = plans.find((p) => p.id === minTier);
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(403).json({ error: 'Upgrade required', requiredPlan: minTier });
    }
    return res
      .status(403)
      .send(
        appLayout(
          'Upgrade required',
          req.user,
          `<h1>Upgrade required</h1>
           <p data-testid="upgrade-required">This page is available on the ${plan.name} plan and above.</p>
           <p><a href="/app/billing">See upgrade options</a></p>`
        )
      );
  };
}

// ---------------------------------------------------------------------------
// HTML layout for signed-in app pages
// ---------------------------------------------------------------------------
const NAV = [
  { href: '/app', label: 'Dashboard', tier: 'free' },
  { href: '/app/projects', label: 'Projects', tier: 'free' },
  { href: '/app/reports', label: 'Reports', tier: 'plus' },
  { href: '/app/team', label: 'Team', tier: 'team' },
  { href: '/app/api-keys', label: 'API keys', tier: 'team' },
  { href: '/app/billing', label: 'Billing', tier: 'free' },
];

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

function appLayout(title, user, body) {
  const plan = plans.find((p) => p.id === user.tier);
  const nav = NAV.map((item) => {
    if (TIER_RANK[user.tier] >= TIER_RANK[item.tier]) {
      return `<li><a href="${item.href}">${item.label}</a></li>`;
    }
    // Locked items are shown but not linked: this is what the UI-layer tests check
    const needed = plans.find((p) => p.id === item.tier).name;
    return `<li><span class="locked" data-locked="true" data-feature="${item.label}">${item.label} <span class="badge">${needed}</span></span></li>`;
  }).join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | Quillmate</title>
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/assets/styles.css">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <a class="logo" href="/app">Quillmate</a>
    <div class="account">
      <span data-testid="current-plan">${plan.name} plan</span>
      <span data-testid="current-user">${escapeHtml(user.email)}</span>
      <form method="post" action="/logout"><button type="submit">Log out</button></form>
    </div>
  </header>
  <div class="app-shell">
    <nav aria-label="App"><ul class="app-nav">${nav}</ul></nav>
    <main id="main">${body}</main>
  </div>
  <script src="/assets/app.js"></script>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Public routes
// ---------------------------------------------------------------------------
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Browsers request /favicon.ico on their own, even when a page links an icon
app.get('/favicon.ico', (req, res) =>
  res.type('image/svg+xml').sendFile(path.join(__dirname, 'public', 'assets', 'favicon.svg'))
);

if (FAULTS.has('contrast')) {
  app.get('/assets/styles.css', (req, res) => {
    const css = fs.readFileSync(path.join(__dirname, 'public', 'assets', 'styles.css'), 'utf8');
    res.type('text/css').send(`${css}\n.locked { color: #c8cdd2; }\n`);
  });
}

if (FAULTS.has('broken-link')) {
  app.get('/features', (req, res) => {
    const html = fs.readFileSync(path.join(__dirname, 'public', 'features.html'), 'utf8');
    res.type('html').send(html.replace('Available on all plans.</p>', '<a href="/docs/projects">Learn more</a></p>'));
  });
}

// Clean URLs for the static pages: /pricing -> public/pricing.html
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
app.post('/api/login', (req, res) => {
  const { email, password, next } = req.body || {};
  const user = users.find((u) => u.email === String(email || '').toLowerCase().trim());
  const isForm = req.is('application/x-www-form-urlencoded');

  if (!user || password !== PASSWORD) {
    if (isForm) return res.redirect('/login?error=1');
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  res.cookie(COOKIE, user.email, { signed: true, httpOnly: true, sameSite: 'lax' });
  if (isForm) {
    // Only allow redirects within the app
    const target = typeof next === 'string' && next.startsWith('/app') ? next : '/app';
    return res.redirect(target);
  }
  return res.json({ email: user.email, tier: user.tier });
});

app.post('/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.redirect('/');
});

app.post('/api/logout', (req, res) => {
  res.clearCookie(COOKIE);
  res.json({ ok: true });
});

app.get('/api/me', requireLoginApi, (req, res) => {
  res.json({ email: req.user.email, name: req.user.name, tier: req.user.tier });
});

// ---------------------------------------------------------------------------
// Pricing API: the single source of truth the pages should agree with
// ---------------------------------------------------------------------------
app.get('/api/plans', (req, res) => {
  res.json(plans.map(({ id, name, priceMonthly, currency }) => ({ id, name, priceMonthly, currency })));
});

app.get('/api/checkout/preview', requireLoginApi, (req, res) => {
  const plan = plans.find((p) => p.id === req.query.plan);
  if (!plan) return res.status(400).json({ error: 'Unknown plan' });
  res.json({ plan: plan.id, priceMonthly: plan.priceMonthly, currency: plan.currency, totalDueToday: plan.priceMonthly });
});

// ---------------------------------------------------------------------------
// App pages (signed in)
// ---------------------------------------------------------------------------
app.get('/app', requireLoginPage, (req, res) => {
  res.send(
    appLayout(
      'Dashboard',
      req.user,
      `<h1>Welcome back, ${escapeHtml(req.user.name)}</h1>
       <p>Pick up where you left off, or start a new draft from Projects.</p>`
    )
  );
});

app.get('/app/projects', requireLoginPage, (req, res) => {
  res.send(
    appLayout(
      'Projects',
      req.user,
      `<h1>Projects</h1>
       <ul data-testid="project-list">
         <li>Product launch blog post</li>
         <li>Onboarding email series</li>
         <li>Help centre: getting started</li>
       </ul>`
    )
  );
});

app.get('/app/reports', requireLoginPage, requireTier('plus'), (req, res) => {
  res.send(
    appLayout(
      'Reports',
      req.user,
      `<h1>Reports</h1>
       <p>Writing activity for the last 30 days.</p>
       <table>
         <caption>Words written per project</caption>
         <thead><tr><th scope="col">Project</th><th scope="col">Words</th></tr></thead>
         <tbody>
           <tr><td>Product launch blog post</td><td>1,840</td></tr>
           <tr><td>Onboarding email series</td><td>2,310</td></tr>
         </tbody>
       </table>
       <button type="button" id="export-report">Export CSV</button>
       <p id="export-status" role="status"></p>`
    )
  );
});

app.get('/app/team', requireLoginPage, requireTier('team'), (req, res) => {
  res.send(
    appLayout(
      'Team',
      req.user,
      `<h1>Team</h1>
       <p>Manage who can access this workspace.</p>
       <ul data-testid="team-list" id="team-list"><li>Loading members…</li></ul>`
    )
  );
});

app.get('/app/api-keys', requireLoginPage, requireTier('team'), (req, res) => {
  res.send(
    appLayout(
      'API keys',
      req.user,
      `<h1>API keys</h1>
       <p>Create keys to use Quillmate from your own tools.</p>
       <button type="button" id="create-key">Create key</button>
       <p id="key-status" role="status"></p>`
    )
  );
});

app.get('/app/billing', requireLoginPage, (req, res) => {
  const current = plans.find((p) => p.id === req.user.tier);
  const options = plans
    .filter((p) => TIER_RANK[p.id] > TIER_RANK[req.user.tier])
    .map(
      (p) => `<li class="upgrade-option" data-plan="${p.id}">
        <h2>${p.name}</h2>
        <p class="price" data-testid="upgrade-price-${p.id}">$${p.priceMonthly}/month</p>
      </li>`
    )
    .join('');

  res.send(
    appLayout(
      'Billing',
      req.user,
      `<h1>Billing</h1>
       <p>You are on the <strong data-testid="billing-current-plan">${current.name}</strong> plan.</p>
       ${options ? `<h2 class="visually-hidden">Upgrade options</h2><ul class="upgrade-options">${options}</ul>` : '<p>You are on our highest plan.</p>'}`
    )
  );
});

// ---------------------------------------------------------------------------
// Gated APIs: server-side checks (what the request-replay tests target)
// ---------------------------------------------------------------------------
app.post('/api/reports/export', requireLoginApi, requireTier('plus'), (req, res) => {
  res.json({ ok: true, file: 'quillmate-report.csv', rows: 2 });
});

app.get('/api/team/members', requireLoginApi, requireTier('team'), (req, res) => {
  res.json({ members: [{ email: req.user.email, role: 'owner' }] });
});

app.post('/api/keys', requireLoginApi, requireTier('team'), (req, res) => {
  res.status(201).json({ id: 'key_demo_001', prefix: 'qm_demo_' });
});

// ---------------------------------------------------------------------------
// Contact form endpoint
// ---------------------------------------------------------------------------
// PLANTED DEFECT (QM-001): the server checks that an email is present but does
// not check its format. The browser form catches bad emails, so the bug only
// shows when the form's own validation is bypassed (e.g. a direct API call).
app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body || {};
  const errors = {};

  if (!name || !String(name).trim()) errors.name = 'Name is required';
  if (!email || !String(email).trim()) errors.email = 'Email is required';
  else if (FAULTS.has('contact-fixed') && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
    errors.email = 'Enter a valid email address';
  }
  const text = String(message || '').trim();
  if (text.length < 10) errors.message = 'Message must be at least 10 characters';
  if (text.length > 2000) errors.message = 'Message must be 2000 characters or fewer';

  if (Object.keys(errors).length) return res.status(400).json({ errors });
  return res.json({ ok: true, ticketId: `QM-T-${Date.now()}` });
});

// ---------------------------------------------------------------------------
// 404
// ---------------------------------------------------------------------------
app.use((req, res) => {
  if (req.originalUrl.startsWith('/api/')) return res.status(404).json({ error: 'Not found' });
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'));
});

app.listen(PORT, () => {
  console.log(`Quillmate running at http://localhost:${PORT}`);
  if (FAULTS.size) console.log(`Faults switched on: ${[...FAULTS].join(', ')}`);
});
