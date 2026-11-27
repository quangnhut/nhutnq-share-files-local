'use strict';

// Bare HTML pages for the share list and folder contents.
// Plan 10 adds sorting, icons, hidden-file filtering, pagination and styling.

const fs = require('fs');
const path = require('path');
const { escapeHtml, page } = require('./html');

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${i === 0 ? bytes : bytes.toFixed(1)} ${units[i]}`;
}

/** @param {{ id: string, name: string }[]} shares */
function renderShareList(shares) {
  const items = shares
    .map((s) => `<li><a href="/s/${encodeURIComponent(s.id)}/">📁 ${escapeHtml(s.name)}</a></li>`)
    .join('');
  return page(
    'Shared folders',
    shares.length ? `<ul>${items}</ul>` : '<p class="empty">No folders shared yet.</p>'
  );
}

/**
 * @param {{ id: string, name: string }} share
 * @param {string} dir          absolute folder path (already safe-resolved)
 * @param {string[]} crumbs     decoded path segments below the share root
 */
async function renderFolder(share, dir, crumbs) {
  const dirents = await fs.promises.readdir(dir, { withFileTypes: true });
  const entries = (
    await Promise.all(
      dirents.map(async (d) => {
        const stat = await fs.promises.stat(path.join(dir, d.name)).catch(() => null);
        return stat && { name: d.name, isDir: stat.isDirectory(), size: stat.size };
      })
    )
  )
    .filter(Boolean)
    .sort((a, b) => b.isDir - a.isDir || collator.compare(a.name, b.name));

  const base = `/s/${encodeURIComponent(share.id)}/`;
  let href = base;
  const nav = [`<a href="/">Home</a>`, `<a href="${base}">${escapeHtml(share.name)}</a>`];
  for (const c of crumbs) {
    href += `${encodeURIComponent(c)}/`;
    nav.push(`<a href="${href}">${escapeHtml(c)}</a>`);
  }

  const items = entries
    .map((e) =>
      e.isDir
        ? `<li><a href="${encodeURIComponent(e.name)}/">📁 ${escapeHtml(e.name)}</a></li>`
        : `<li><a href="${encodeURIComponent(e.name)}">📄 ${escapeHtml(e.name)}<span class="size">${formatSize(e.size)}</span></a></li>`
    )
    .join('');

  return page(
    crumbs.at(-1) ?? share.name,
    `<nav>${nav.join(' / ')}</nav>` +
      (entries.length ? `<ul>${items}</ul>` : '<p class="empty">This folder is empty.</p>')
  );
}

module.exports = { renderShareList, renderFolder, formatSize };
