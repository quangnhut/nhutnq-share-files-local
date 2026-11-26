#!/usr/bin/env node
// PreToolUse(Edit|Write): stops edits to secrets, lockfiles and git internals.
'use strict';
const path = require('path');
const readInput = require('./_read-input.cjs');

const PROTECTED = [
  [/(^|\/)\.env(\..*)?$/, 'environment/secret file'],
  [/(^|\/)package-lock\.json$/, 'lockfile; change it via npm install instead'],
  [/(^|\/)\.git\//, 'git internals'],
  [/(^|\/)(dist|release|out)\//, 'build output; regenerate with the build script instead'],
  [/\.(pfx|p12|pem|key)$/, 'signing key / certificate'],
];

(async () => {
  const input = await readInput();
  const file = (input.tool_input && input.tool_input.file_path) || '';
  const rel = path.relative(process.env.CLAUDE_PROJECT_DIR || process.cwd(), file).replace(/\\/g, '/');

  for (const [re, why] of PROTECTED) {
    if (re.test(rel)) {
      console.error(`Blocked by protect-files hook: ${rel} is a ${why}.`);
      process.exit(2);
    }
  }
  process.exit(0);
})();
