'use strict';

const { APP_NAME } = require('../../shared/constants');

/** Escape text for HTML element content and quoted attributes. */
function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

// Minimal look until plan 10 adds the real stylesheet. Inline style is allowed by the CSP.
const STYLE = `
  body { margin: 0 auto; max-width: 860px; padding: 16px; font: 16px/1.5 system-ui, sans-serif; color: #1c2330; background: #f6f7f9; }
  @media (prefers-color-scheme: dark) { body { color: #e6e9ee; background: #15181d; } a { color: #6cb8ff; } }
  h1 { font-size: 20px; } nav { margin-bottom: 12px; color: #6b7380; }
  ul { list-style: none; padding: 0; } li { padding: 10px 4px; border-bottom: 1px solid #8883; }
  li a { display: block; text-decoration: none; } .size { float: right; color: #6b7380; font-size: 14px; }
  .empty { color: #6b7380; }`;

/** Full HTML page. `title` is escaped; `body` must already be safe HTML. */
function page(title, body) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · ${APP_NAME}</title><style>${STYLE}</style></head>
<body><h1>${APP_NAME}</h1>${body}</body></html>`;
}

module.exports = { escapeHtml, page };
