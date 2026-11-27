'use strict';

// URL → handler.
//   GET /                 share list
//   GET /s/<id>/<path>/   folder listing
//   GET /s/<id>/<path>    file download
// Upload (POST) arrives in plan 11.

const fs = require('fs');
const { resolveSafePath } = require('./safe-path');
const { renderShareList, renderFolder } = require('./listing');
const { sendFile } = require('./download');
const { page } = require('./html');

const SHARE_ROUTE = /^\/s\/([a-z0-9]+)(\/.*)?$/;

function sendText(res, status, message, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(page(message, `<p>${message}</p><p><a href="/">Back to shared folders</a></p>`));
}

function redirect(res, location) {
  res.writeHead(301, { Location: location });
  res.end();
}

/**
 * @param {{ getShares: () => { id: string, name: string, path: string }[] }} deps
 */
function createRouter({ getShares }) {
  async function route(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return sendText(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    }
    // Keep the path percent-encoded; resolveSafePath decodes it exactly once.
    const { pathname, search } = new URL(req.url, 'http://localhost');

    if (pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(renderShareList(getShares()));
    }

    const m = SHARE_ROUTE.exec(pathname);
    const share = m && getShares().find((s) => s.id === m[1]);
    if (!share) return sendText(res, 404, 'Not found');

    const rest = m[2] ?? '';
    if (rest === '') return redirect(res, `${pathname}/${search}`);

    const target = await resolveSafePath(share.path, rest.slice(1));
    const stat = target && (await fs.promises.stat(target).catch(() => null));
    if (!stat) return sendText(res, 404, 'Not found');

    if (stat.isDirectory()) {
      if (!pathname.endsWith('/')) return redirect(res, `${pathname}/${search}`);
      const crumbs = rest.slice(1).split('/').filter(Boolean).map(decodeURIComponent);
      const html = await renderFolder(share, target, crumbs);
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(req.method === 'HEAD' ? undefined : html);
    }
    if (pathname.endsWith('/')) return sendText(res, 404, 'Not found');
    return sendFile(req, res, target, stat);
  }

  return function router(req, res) {
    route(req, res).catch(() => {
      // Never leak paths or stacks to clients.
      if (!res.headersSent) sendText(res, 500, 'Something went wrong');
      else res.destroy();
    });
  };
}

module.exports = { createRouter };
