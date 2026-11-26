#!/usr/bin/env node
// PostToolUse(Edit|Write): scans edited source files for anything that breaks the
// "LAN only, 100% private, no cloud" promise. Exit 2 feeds the findings back to Claude.
'use strict';
const fs = require('fs');
const path = require('path');
const readInput = require('./_read-input.cjs');

const CHECKS = [
  [/https?:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)[a-z0-9.-]+\.[a-z]{2,}/i,
    'external URL (no CDN, fonts, APIs or links that load remote resources)'],
  [/\b(sentry|mixpanel|posthog|amplitude|google-analytics|gtag\(|segment\.io|firebase)\b/i, 'telemetry/cloud SDK'],
  [/\bautoUpdater\b|electron-updater|update-electron-app/, 'auto-updater (contacts a remote server)'],
  [/nodeIntegration\s*:\s*true/, 'nodeIntegration: true (keep it false; use preload + contextBridge)'],
  [/contextIsolation\s*:\s*false/, 'contextIsolation: false (must stay true)'],
  [/webSecurity\s*:\s*false/, 'webSecurity: false'],
];

(async () => {
  const input = await readInput();
  const file = (input.tool_input && input.tool_input.file_path) || '';
  const rel = path.relative(process.env.CLAUDE_PROJECT_DIR || process.cwd(), file).replace(/\\/g, '/');

  // Only app source; docs/plans/tests may legitimately mention these words.
  if (!/^src\/.*\.(c?js|mjs|html|css)$/.test(rel) || !fs.existsSync(file)) process.exit(0);

  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const findings = [];
  lines.forEach((line, i) => {
    if (/lan-only-check:\s*ignore/.test(line)) return;
    for (const [re, why] of CHECKS) if (re.test(line)) findings.push(`${rel}:${i + 1} ${why}\n    ${line.trim()}`);
  });

  if (findings.length) {
    console.error(
      'LAN-only check failed (.claude/rules/lan-only-privacy.md):\n' +
        findings.join('\n') +
        '\nFix it, or add a `lan-only-check: ignore` comment on that line if the user approved it.'
    );
    process.exit(2);
  }
  process.exit(0);
})();
