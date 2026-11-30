'use strict';

const { APP_NAME } = require('../../shared/constants');
const { version } = require('./assets');
const { normalizeLanguage } = require('../../shared/i18n');

/** Escape text for HTML element content and quoted attributes. */
function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

// One SVG sprite per page; rows reference it with <use>. No xmlns needed inside HTML.
const ICONS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
<symbol id="i-folder" viewBox="0 0 24 24"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></symbol>
<symbol id="i-video" viewBox="0 0 24 24"><rect x="3" y="5" width="13" height="14" rx="2"/><path d="m16 10 5-3v10l-5-3z"/></symbol>
<symbol id="i-audio" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></symbol>
<symbol id="i-image" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-5-5L5 21"/></symbol>
<symbol id="i-doc" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h6"/></symbol>
<symbol id="i-archive" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="5" rx="1"/><path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8M10 12h4"/></symbol>
<symbol id="i-other" viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/></symbol>
</svg>`;

/** `<svg>` that shows one icon from the sprite. */
function icon(kind) {
  return `<svg class="ic ic-${kind}" aria-hidden="true"><use href="#i-${kind}"/></svg>`;
}

/** Full HTML page. `title` is escaped; `body` must already be safe HTML. */
function page(title, body, lang) {
  return `<!doctype html>
<html lang="${normalizeLanguage(lang)}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${escapeHtml(title)} · ${APP_NAME}</title>
<link rel="stylesheet" href="/_assets/app.css?v=${version}">
<script src="/_assets/app.js?v=${version}" defer></script>
</head><body>${ICONS}
<header class="top"><a class="brand" href="/"><img class="logo" src="/_assets/logo.png?v=${version}" alt="" width="28" height="28">${APP_NAME}</a></header>
<main>${body}</main>
</body></html>`;
}

module.exports = { escapeHtml, page, icon };
