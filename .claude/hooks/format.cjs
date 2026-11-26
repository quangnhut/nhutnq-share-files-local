#!/usr/bin/env node
// PostToolUse(Edit|Write): runs the project's local Prettier on the edited file.
// Does nothing until Prettier is installed in node_modules, and never blocks.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const readInput = require('./_read-input.cjs');

(async () => {
  const input = await readInput();
  const file = (input.tool_input && input.tool_input.file_path) || '';
  const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();
  const bin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'prettier.cmd' : 'prettier');

  if (!/\.(c?js|mjs|json|html|css|md)$/.test(file) || !fs.existsSync(bin) || !fs.existsSync(file)) process.exit(0);
  if (file.includes(`${path.sep}.claude${path.sep}plans${path.sep}`)) process.exit(0);

  spawnSync(bin, ['--write', '--log-level', 'warn', file], { cwd: root, stdio: 'ignore', shell: process.platform === 'win32' });
  process.exit(0);
})();
