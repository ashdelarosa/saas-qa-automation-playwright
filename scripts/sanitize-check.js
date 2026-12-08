#!/usr/bin/env node
// Sanitization guard
// ------------------
// Stops confidential terms (real product name, domain, routes, prices, emails)
// from ever reaching this public repo.
//
// The terms live in a private list that is never committed:
//   - locally: a .denylist file in the repo root (ignored by git)
//   - in CI:   the DENYLIST repository secret
// One term per line; lines starting with # are comments. Matching ignores case.
//
// Modes:
//   node scripts/sanitize-check.js                  every file in the repo + all commit messages
//   node scripts/sanitize-check.js --staged         only what is about to be committed (pre-commit hook)
//   node scripts/sanitize-check.js --message <file> a commit message (commit-msg hook)

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const IN_CI = !!process.env.CI;
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });

function loadTerms() {
  const file = path.join(ROOT, '.denylist');
  const raw = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : process.env.DENYLIST || '';
  return raw
    .split(/\r?\n/)
    .map((t) => t.trim())
    .filter((t) => t && !t.startsWith('#'))
    .map((t) => t.toLowerCase());
}

// In CI only the term's number is printed, so the term never appears in a public log
function describe(term, index) {
  return IN_CI ? `term #${index + 1} of the denylist` : `"${term}"`;
}

function scanText(text, label, terms, hits) {
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const lower = line.toLowerCase();
    terms.forEach((term, t) => {
      if (lower.includes(term)) hits.push(`${label}:${i + 1}  contains ${describe(term, t)}`);
    });
  });
}

function main() {
  const terms = loadTerms();
  if (!terms.length) {
    console.log('sanitize-check: no denylist found (.denylist file or DENYLIST secret), so nothing to check.');
    return 0;
  }

  const args = process.argv.slice(2);
  const hits = [];

  if (args[0] === '--message') {
    scanText(fs.readFileSync(args[1], 'utf8'), 'commit message', terms, hits);
  } else if (args[0] === '--staged') {
    const files = git('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z').split('\0').filter(Boolean);
    for (const file of files) {
      scanText(file, `file name`, terms, hits);
      scanText(git('show', `:${file}`), file, terms, hits);
    }
  } else {
    const files = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean);
    for (const file of files) {
      if (!fs.existsSync(path.join(ROOT, file))) continue;
      scanText(file, 'file name', terms, hits);
      scanText(fs.readFileSync(path.join(ROOT, file), 'utf8'), file, terms, hits);
    }
    let log = [];
    try {
      log = git('log', '--format=%h %B%x00').split('\0').filter((m) => m.trim());
    } catch {
      // no commits yet: nothing in the history to check
    }
    for (const entry of log) {
      const [hash] = entry.trim().split(' ');
      scanText(entry.trim().slice(hash.length + 1), `commit ${hash} message`, terms, hits);
    }
  }

  if (hits.length) {
    console.error(`sanitize-check: found ${hits.length} confidential term(s). Remove them before committing:\n`);
    for (const hit of hits) console.error(`  ${hit}`);
    return 1;
  }
  console.log(`sanitize-check: clean (${terms.length} terms checked).`);
  return 0;
}

process.exit(main());
