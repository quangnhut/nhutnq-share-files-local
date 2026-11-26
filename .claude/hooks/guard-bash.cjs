#!/usr/bin/env node
// PreToolUse(Bash): blocks destructive commands and cloud/telemetry dependencies.
// Exit 2 = block the tool call; stderr is shown to Claude as the reason.
'use strict';
const readInput = require('./_read-input.cjs');

const DANGEROUS = [
  [/\brm\s+-[a-z]*r[a-z]*f?\s+(\/|~|\$HOME|\.\s*$|\*)/i, 'recursive delete of a root/home/cwd path'],
  [/\bgit\s+push\b.*--force(?!-with-lease)/, 'force push (use --force-with-lease, and never on main)'],
  [/\bgit\s+push\b.*\b(main|master)\b/, 'pushing directly to main (ask the user first)'],
  [/\bgit\s+reset\s+--hard\b/, 'git reset --hard discards work (ask the user first)'],
  [/\bnpm\s+publish\b/, 'npm publish (this is a desktop app, never published to npm)'],
];

// LAN-only / no-cloud: packages that phone home or exist to talk to cloud services.
const FORBIDDEN_PKGS = [
  /@?sentry/i, /analytics/i, /mixpanel/i, /segment/i, /amplitude/i, /posthog/i,
  /firebase/i, /aws-sdk|@aws-sdk/i, /@google-cloud/i, /@azure/i, /dropbox/i,
  /ngrok/i, /localtunnel/i, /cloudflared/i, /update-electron-app/i, /electron-updater/i,
];

(async () => {
  const input = await readInput();
  const cmd = (input.tool_input && input.tool_input.command) || '';

  for (const [re, why] of DANGEROUS) {
    if (re.test(cmd)) {
      console.error(`Blocked by guard-bash hook: ${why}.\nCommand: ${cmd}`);
      process.exit(2);
    }
  }

  const install = cmd.match(/\b(npm\s+(i|install|add)|yarn\s+add|pnpm\s+(add|i|install))\s+(.+)/);
  if (install) {
    const pkgs = install[4].split(/\s+/).filter((p) => p && !p.startsWith('-'));
    const bad = pkgs.filter((p) => FORBIDDEN_PKGS.some((re) => re.test(p)));
    if (bad.length) {
      console.error(
        `Blocked by guard-bash hook: ${bad.join(', ')} conflicts with the LAN-only / no-cloud rule ` +
          `(.claude/rules/lan-only-privacy.md). Ask the user before adding it.`
      );
      process.exit(2);
    }
  }
  process.exit(0);
})();
