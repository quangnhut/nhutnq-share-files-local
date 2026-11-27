'use strict';

// URL → handler.
//   GET  /                      share list
//   GET  /s/<id>/<path>/        folder listing   (?sort=name|size|date&order=asc|desc&page=N)
//   POST /s/<id>/<path>/        upload into that folder (plan 11)
//   GET  /s/<id>/<path>         file download    (?inline=1 to view safe types in the browser)
//   GET  /_assets/<name>        css/js for the pages

const fs = require('fs');
const { resolveSafePath } = require('./safe-path');
const { renderShareList, renderFolder, parseListQuery } = require('./listing');
const { sendFile } = require('./download');
const { serveAsset } = require('./assets');
const { handleUpload, formatLimit } = require('./upload');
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

function redirect(res, location, status = 301) {
  res.writeHead(status, { Location: location });
  res.end();
}

/**
 * CSRF defence for uploads: a page on another site must not be able to post into a share
 * through a phone's browser. Browsers send Origin / Sec-Fetch-Site on POST; curl sends neither
 * (and isn't a CSRF vector), so missing headers are allowed.
 */
function isSameOrigin(req) {
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return false;
  const origin = req.headers.origin;
  return origin === undefined || origin === `http://${req.headers.host}`;
}

/**
 * @param {{
 *   getShares: () => { id: string, name: string, path: string }[],
 *   getAllowUpload: () => boolean,
 *   upload: { maxBytes: number, getFreeBytes: (dir: string) => Promise<number> },
 * }} deps
 */
function createRouter({ getShares, getAllowUpload, upload, onBytes = () => {} }) {
  async function route(req, res) {
    const isPost = req.method === 'POST';
    if (req.method !== 'GET' && req.method !== 'HEAD' && !isPost) {
      return sendText(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
    }
    // Keep the path percent-encoded; resolveSafePath decodes it exactly once.
    const { pathname, search, searchParams } = new URL(req.url, 'http://localhost');
    const m = SHARE_ROUTE.exec(pathname);
    if (isPost && !m) return sendText(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });

    if (pathname === '/') return sendHtml(req, res, await renderShareList(getShares()));
    if (pathname === '/favicon.ico') {
      res.writeHead(204); // app icon arrives with packaging (plan 13)
      return res.end();
    }
    if (pathname.startsWith('/_assets/')) {
      if (serveAsset(req, res, pathname.slice('/_assets/'.length))) return;
      return sendText(res, 404, 'Not found');
    }

    const share = m && getShares().find((s) => s.id === m[1]);
    if (!share) return sendText(res, 404, 'Not found');

    const rest = m[2] ?? '';
    if (rest === '' && !isPost) return redirect(res, `${pathname}/${search}`);

    const target = await resolveSafePath(share.path, rest.slice(1));
    const stat = target && (await fs.promises.stat(target).catch(() => null));
    if (!stat) return sendText(res, 404, 'Not found');

    if (isPost) {
      if (!stat.isDirectory()) return sendText(res, 405, 'Method not allowed', { Allow: 'GET, HEAD' });
      return receiveUpload(req, res, target, `${pathname}${search}`);
    }

    if (stat.isDirectory()) {
      if (!pathname.endsWith('/')) return redirect(res, `${pathname}/${search}`);
      const crumbs = rest.slice(1).split('/').filter(Boolean).map(decodeURIComponent);
      const uploadUi = getAllowUpload()
        ? { maxBytes: upload.maxBytes, label: formatLimit(upload.maxBytes) }
        : null;
      return sendHtml(
        req,
        res,
        await renderFolder(share, target, crumbs, parseListQuery(searchParams), uploadUi)
      );
    }
    if (pathname.endsWith('/')) return sendText(res, 404, 'Not found');
    return sendFile(req, res, target, stat, { inline: searchParams.get('inline') === '1', onBytes });
  }

  async function receiveUpload(req, res, dir, backTo) {
    const wantsJson = (req.headers.accept || '').includes('application/json');
    const reply = (status, payload) => {
      if (wantsJson) {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify(payload));
      }
      if (status === 201) return redirect(res, backTo, 303); // no-JS form: back to the folder
      sendText(res, status, payload.error || 'Upload failed');
    };
    if (!isSameOrigin(req)) return reply(403, { error: 'Uploads must come from this page.' });
    if (!getAllowUpload()) return reply(403, { error: 'Uploads are turned off on the PC.' });
    return handleUpload(req, res, { dir, ...upload, reply, onBytes });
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
