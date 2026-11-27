'use strict';

// Map a URL path inside a share to a real file path, without ever escaping the share.
// See .claude/rules/file-server-security.md.

const fs = require('fs');
const path = require('path');

const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\..*)?$/i;

/**
 * True if `p` is `root` or inside it. Case-insensitive on Windows.
 * @param {string} root  absolute
 * @param {string} p     absolute
 */
function isInside(root, p, platform = process.platform) {
  const impl = platform === 'win32' ? path.win32 : path.posix;
  const fold = (s) => (platform === 'win32' ? s.toLowerCase() : s);
  const r = fold(root);
  const q = fold(p);
  return q === r || q.startsWith(r.endsWith(impl.sep) ? r : r + impl.sep);
}

/**
 * Resolve a still-percent-encoded path relative to a share root.
 * Returns the real absolute path, or null if it is malformed, escapes the share
 * (including via symlinks/junctions), or doesn't exist. Callers answer null with 404.
 * @param {string} root        the share's folder
 * @param {string} encodedRel  e.g. "sub/My%20File.txt"
 * @returns {Promise<string | null>}
 */
async function resolveSafePath(root, encodedRel) {
  let rel;
  try {
    rel = decodeURIComponent(encodedRel);
  } catch {
    return null;
  }
  if (rel.includes('\0')) return null;

  // Backslash is a separator on Windows; treat it as one everywhere so `..\` can't sneak through.
  const segments = rel.split(/[/\\]+/).filter(Boolean);
  for (const seg of segments) {
    if (seg === '..' || seg === '.' || seg.includes(':') || WINDOWS_DEVICE.test(seg)) return null;
  }

  try {
    const realRoot = await fs.promises.realpath(root);
    const target = await fs.promises.realpath(path.resolve(realRoot, ...segments));
    return isInside(realRoot, target) ? target : null;
  } catch {
    return null; // missing root or target
  }
}

module.exports = { resolveSafePath, isInside };
