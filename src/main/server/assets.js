'use strict';

// Static assets for the browser page, from src/web/. Loaded once, served from memory with a
// content-hash version so they can be cached for a year.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const WEB_DIR = path.join(__dirname, '..', '..', 'web');
const ASSETS_DIR = path.join(__dirname, '..', '..', '..', 'assets');
const TYPES = {
  'app.css': ['text/css; charset=utf-8', WEB_DIR],
  'app.js': ['text/javascript; charset=utf-8', WEB_DIR],
  'logo.png': ['image/png', ASSETS_DIR], // page header logo, drawn by scripts/make-icons.js
};

const files = {};
const hash = crypto.createHash('sha256');
for (const [name, [type, dir]] of Object.entries(TYPES)) {
  const body = fs.readFileSync(path.join(dir, name));
  files[name] = { body, type };
  hash.update(body);
}
const version = hash.digest('hex').slice(0, 10);

// App icon from scripts/make-icons.js (plan 13). Fixed URL, so a 1-day cache rather than immutable.
const favicon = fs.readFileSync(path.join(ASSETS_DIR, 'favicon.ico'));

/** @returns {boolean} false if `name` isn't an asset */
function serveAsset(req, res, name) {
  const f = Object.hasOwn(files, name) && files[name];
  if (!f) return false;
  res.writeHead(200, {
    'Content-Type': f.type,
    'Content-Length': f.body.length,
    'Cache-Control': 'public, max-age=31536000, immutable',
  });
  res.end(req.method === 'HEAD' ? undefined : f.body);
  return true;
}

function serveFavicon(req, res) {
  res.writeHead(200, {
    'Content-Type': 'image/x-icon',
    'Content-Length': favicon.length,
    'Cache-Control': 'public, max-age=86400',
  });
  res.end(req.method === 'HEAD' ? undefined : favicon);
}

module.exports = { serveAsset, serveFavicon, version };
