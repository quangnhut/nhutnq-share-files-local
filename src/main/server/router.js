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
const { serveAsset, serveFavicon } = require('./assets');
const { handleUpload, formatLimit } = require('./upload');
const { page, escapeHtml } = require('./html');
const { t } = require('../../shared/i18n');

const SHARE_ROUTE = /^\/s\/([a-z0-9]+)(\/.*)?$/;

function sendText(res, lang, status, message, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', ...headers });
  res.end(
    page(
      message,
      `<p>${escapeHtml(message)}</p><p><a href="/">${escapeHtml(t(lang, 'web.backHome'))}</a></p>`,
      lang
    )
  );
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
 *   getLanguage?: () => string,
 *   upload: { maxBytes: number, getFreeBytes: (dir: string) => Promise<number> },
 * }} deps
 */
function createRouter({ getShares, getAllowUpload, getLanguage = () => undefined, upload, onBytes = () => {} }) {
  async function route(req, res, lang) {
    const notFound = () => sendText(res, lang, 404, t(lang, 'web.err.notFound'));
    const notAllowed = () => sendText(res, lang, 405, t(lang, 'web.err.method'), { Allow: 'GET, HEAD' });
    const isPost = req.method === 'POST';
    if (req.method !== 'GET' && req.method !== 'HEAD' && !isPost) return notAllowed();
    // Keep the path percent-encoded; resolveSafePath decodes it exactly once.
    const { pathname, search, searchParams } = new URL(req.url, 'http://localhost');
    const m = SHARE_ROUTE.exec(pathname);
    if (isPost && !m) return notAllowed();

    if (pathname === '/') return sendHtml(req, res, await renderShareList(getShares(), lang));
    if (pathname === '/favicon.ico') return serveFavicon(req, res);
    if (pathname.startsWith('/_assets/')) {
      if (serveAsset(req, res, pathname.slice('/_assets/'.length))) return;
      return notFound();
    }

    const share = m && getShares().find((s) => s.id === m[1]);
    if (!share) return notFound();

    const rest = m[2] ?? '';
    if (rest === '' && !isPost) return redirect(res, `${pathname}/${search}`);

    const target = await resolveSafePath(share.path, rest.slice(1));
    const stat = target && (await fs.promises.stat(target).catch(() => null));
    if (!stat) return notFound();

    if (isPost) {
      if (!stat.isDirectory()) return notAllowed();
      return receiveUpload(req, res, target, `${pathname}${search}`, lang);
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
        await renderFolder(share, target, crumbs, parseListQuery(searchParams), uploadUi, lang)
      );
    }
    if (pathname.endsWith('/')) return notFound();
    return sendFile(req, res, target, stat, { inline: searchParams.get('inline') === '1', onBytes });
  }

  async function receiveUpload(req, res, dir, backTo, lang) {
    const wantsJson = (req.headers.accept || '').includes('application/json');
    const reply = (status, payload) => {
      if (wantsJson) {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
        return res.end(JSON.stringify(payload));
      }
      if (status === 201) return redirect(res, backTo, 303); // no-JS form: back to the folder
      sendText(res, lang, status, payload.error || t(lang, 'web.err.uploadFailed'));
    };
    if (!isSameOrigin(req)) return reply(403, { error: t(lang, 'web.err.crossOrigin') });
    if (!getAllowUpload()) return reply(403, { error: t(lang, 'web.err.uploadsOff') });
    return handleUpload(req, res, { dir, ...upload, reply, onBytes, lang });
  }

  return function router(req, res) {
    const lang = getLanguage(); // once per request, so one page is never in two languages
    route(req, res, lang).catch(() => {
      // Never leak paths or stacks to clients.
      if (!res.headersSent) sendText(res, lang, 500, t(lang, 'web.err.generic'));
      else res.destroy();
    });
  };
}

module.exports = { createRouter };
