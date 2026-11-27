'use strict';

// Static assets for the browser page, from src/web/. Loaded once, served from memory with a
// content-hash version so they can be cached for a year.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const WEB_DIR = path.join(__dirname, '..', '..', 'web');
const TYPES = { 'app.css': 'text/css; charset=utf-8', 'app.js': 'text/javascript; charset=utf-8' };

const files = {};
const hash = crypto.createHash('sha256');
for (const [name, type] of Object.entries(TYPES)) {
  const body = fs.readFileSync(path.join(WEB_DIR, name));
  files[name] = { body, type };
  hash.update(body);
}
const version = hash.digest('hex').slice(0, 10);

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

module.exports = { serveAsset, version };
