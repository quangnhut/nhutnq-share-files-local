'use strict';

// URL → handler.
//   GET /                      share list
//   GET /s/<id>/<path>/        folder listing   (?sort=name|size|date&order=asc|desc&page=N)
//   GET /s/<id>/<path>         file download    (?inline=1 to view safe types in the browser)
//   GET /_assets/<name>        css/js for the pages
// Upload (POST) arrives in plan 11.

const fs = require('fs');
const { resolveSafePath } = require('./safe-path');
const { renderShareList, renderFolder, parseListQuery } = require('./listing');
const { sendFile } = require('./download');
const { serveAsset } = require('./assets');
const { page, escapeHtml } = require('./html');

const SHARE_ROUTE = /^\/s\/([a-z0-9]+)(\/.*)?$/;

function sendText(res, status, message, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(page(message, `<p>${escapeHtml(message)}</p><p><a href="/">Back to shared folders</a></p>`));
}

function sendHtml(req, res, html) {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : html);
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
    const { pathname, search, searchParams } = new URL(req.url, 'http://localhost');

    if (pathname === '/') return sendHtml(req, res, await renderShareList(getShares()));
    if (pathname === '/favicon.ico') {
      res.writeHead(204); // app icon arrives with packaging (plan 13)
      return res.end();
    }
    if (pathname.startsWith('/_assets/')) {
      if (serveAsset(req, res, pathname.slice('/_assets/'.length))) return;
      return sendText(res, 404, 'Not found');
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
      return sendHtml(req, res, await renderFolder(share, target, crumbs, parseListQuery(searchParams)));
    }
    if (pathname.endsWith('/')) return sendText(res, 404, 'Not found');
    return sendFile(req, res, target, stat, { inline: searchParams.get('inline') === '1' });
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
