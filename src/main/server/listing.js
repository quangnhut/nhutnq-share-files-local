'use strict';

// Server-rendered pages: share list and folder contents. Work with JavaScript off.

const fs = require('fs');
const path = require('path');
const { escapeHtml, page, icon } = require('./html');
const { lookup } = require('./mime');
const { t, tn } = require('../../shared/i18n');

// Strings app.js needs (upload widget), written into folder pages as a JSON data block (plan 14).
const CLIENT_KEYS = [
  'up.waiting',
  'up.cancel',
  'up.cancelName',
  'up.tooLarge',
  'up.left',
  'up.savedAs',
  'up.failed',
  'up.lost',
  'up.cancelled',
  'up.sec',
  'up.min',
  'up.hour',
];

/** `<script type="application/json">` is data, not script: CSP `script-src 'self'` still holds. */
function clientStrings(lang) {
  const strings = Object.fromEntries(CLIENT_KEYS.map((k) => [k, t(lang, k)]));
  // `<` escaped so no string can ever close the <script> element.
  const json = JSON.stringify(strings).replace(/</g, '\\u003c');
  return `<script type="application/json" id="i18n">${json}</script>`;
}

const PAGE_SIZE = 1000;
const STAT_CHUNK = 256; // bound concurrent stats on huge folders
const HIDDEN = new Set([
  'desktop.ini',
  'thumbs.db',
  '$recycle.bin',
  'system volume information',
  'pagefile.sys',
  'hiberfil.sys',
  'swapfile.sys',
]);
const SORTS = ['name', 'size', 'date'];
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

/** Dot-files and Windows system entries, by name (no native module needed). */
function isHidden(name) {
  return name.startsWith('.') || HIDDEN.has(name.toLowerCase());
}

function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  while (bytes >= 1024 && i < units.length - 1) {
    bytes /= 1024;
    i++;
  }
  return `${i === 0 ? bytes : bytes.toFixed(1)} ${units[i]}`;
}

/** Local time of the PC, e.g. "2024-05-01 18:30". */
function formatDate(ms) {
  const d = new Date(ms);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** @param {URLSearchParams} params */
function parseListQuery(params) {
  const sort = SORTS.includes(params.get('sort')) ? params.get('sort') : 'name';
  const order = params.get('order') === 'desc' ? 'desc' : 'asc';
  const page = /^\d+$/.test(params.get('page') || '') ? Math.max(1, Number(params.get('page'))) : 1;
  return { sort, order, page };
}

/**
 * @typedef {{ name: string, isDir: boolean, size: number, mtime: number }} Entry
 * @param {Entry[]} entries
 * @param {{ sort: string, order: string }} q
 */
function sortEntries(entries, { sort, order }) {
  const dir = order === 'desc' ? -1 : 1;
  const key = {
    name: (a, b) => collator.compare(a.name, b.name),
    size: (a, b) => a.size - b.size,
    date: (a, b) => a.mtime - b.mtime,
  }[sort];
  return [...entries].sort(
    (a, b) => b.isDir - a.isDir || dir * key(a, b) || collator.compare(a.name, b.name)
  );
}

/** Visible entries of a folder. Unreadable entries (permissions, broken links) are skipped. */
async function readEntries(dir) {
  const dirents = [];
  for await (const d of await fs.promises.opendir(dir)) if (!isHidden(d.name)) dirents.push(d);

  const entries = [];
  for (let i = 0; i < dirents.length; i += STAT_CHUNK) {
    const chunk = await Promise.all(
      dirents.slice(i, i + STAT_CHUNK).map(async (d) => {
        const st = await fs.promises.stat(path.join(dir, d.name)).catch(() => null);
        if (!st) return null;
        const isDir = st.isDirectory();
        return { name: d.name, isDir, size: isDir ? 0 : st.size, mtime: st.mtimeMs };
      })
    );
    entries.push(...chunk.filter(Boolean));
  }
  return entries;
}

async function countVisible(dir) {
  try {
    let n = 0;
    for await (const d of await fs.promises.opendir(dir)) if (!isHidden(d.name)) n++;
    return n;
  } catch {
    return null;
  }
}

const qs = (params) => `?${new URLSearchParams(params).toString().replace(/&/g, '&amp;')}`;

/**
 * @param {{ id: string, name: string, path: string }[]} shares
 * @param {string} [lang]
 */
async function renderShareList(shares, lang) {
  const title = t(lang, 'web.sharedFolders');
  if (!shares.length) {
    return page(title, `<p class="empty">${escapeHtml(t(lang, 'web.noShares'))}</p>`, lang);
  }
  const counts = await Promise.all(shares.map((s) => countVisible(s.path)));
  const rows = shares
    .map((s, i) => {
      const meta = escapeHtml(
        counts[i] === null ? t(lang, 'web.notAvailable') : tn(lang, 'folders.items', counts[i])
      );
      return `<li class="row dir"><a class="main" href="/s/${encodeURIComponent(s.id)}/">${icon('folder')}<span class="name">${escapeHtml(s.name)}</span>
<span class="meta">${meta}</span></a></li>`;
    })
    .join('');
  return page(
    title,
    `<h1 class="title">${escapeHtml(title)}</h1><ul class="list shares">${rows}</ul>`,
    lang
  );
}

/**
 * @param {{ id: string, name: string }} share
 * @param {string} dir        absolute folder path (already safe-resolved)
 * @param {string[]} crumbs   decoded path segments below the share root
 * @param {{ sort: string, order: string, page: number }} q
 * @param {{ maxBytes: number, label: string } | null} [uploadUi]  null when uploads are off
 * @param {string} [lang]
 */
async function renderFolder(share, dir, crumbs, q, uploadUi = null, lang) {
  const tx = (key, vars) => escapeHtml(t(lang, key, vars));
  const all = sortEntries(await readEntries(dir), q);
  const pages = Math.max(1, Math.ceil(all.length / PAGE_SIZE));
  const pageNo = Math.min(q.page, pages);
  const shown = all.slice((pageNo - 1) * PAGE_SIZE, pageNo * PAGE_SIZE);

  // Breadcrumb: Home / Share / a / b (last one is the current page)
  const base = `/s/${encodeURIComponent(share.id)}/`;
  const levels = [{ name: share.name, href: base }];
  let href = base;
  for (const c of crumbs) {
    href += `${encodeURIComponent(c)}/`;
    levels.push({ name: c, href });
  }
  const crumbHtml = [
    `<a href="/">${tx('web.home')}</a>`,
    ...levels.map((l, i) =>
      i === levels.length - 1
        ? `<span aria-current="page">${escapeHtml(l.name)}</span>`
        : `<a href="${l.href}">${escapeHtml(l.name)}</a>`
    ),
  ].join('<span class="sep">/</span>');

  const sortLink = (key, label) => {
    const active = q.sort === key;
    const next = active && q.order === 'asc' ? 'desc' : 'asc';
    const arrow = active ? (q.order === 'asc' ? ' ↑' : ' ↓') : '';
    return `<a href="${qs({ sort: key, order: next })}"${active ? ' class="active"' : ''}>${label}${arrow}</a>`;
  };

  const rows = shown
    .map((e) => {
      const enc = encodeURIComponent(e.name);
      const name = escapeHtml(e.name);
      if (e.isDir) {
        return `<li class="row dir"><a class="main" href="${enc}/">${icon('folder')}<span class="name">${name}</span></a><span class="size"></span><span class="date">${formatDate(e.mtime)}</span><span class="act"></span></li>`;
      }
      const info = lookup(e.name);
      const view = info.inline ? `<a class="view" href="${enc}?inline=1">${tx('web.view')}</a>` : '';
      return `<li class="row file"><a class="main" href="${enc}" download>${icon(info.kind)}<span class="name">${name}</span></a><span class="size">${formatSize(e.size)}</span><span class="date">${formatDate(e.mtime)}</span><span class="act">${view}</span></li>`;
    })
    .join('');

  const pager =
    pages > 1
      ? `<nav class="pager" aria-label="${tx('web.pages')}">${
          pageNo > 1
            ? `<a href="${qs({ sort: q.sort, order: q.order, page: pageNo - 1 })}">${tx('web.prev')}</a>`
            : '<span></span>'
        }<span>${tx('web.pageOf', { page: pageNo, pages })}</span>${
          pageNo < pages
            ? `<a href="${qs({ sort: q.sort, order: q.order, page: pageNo + 1 })}">${tx('web.next')}</a>`
            : '<span></span>'
        }</nav>`
      : '';

  const dirs = all.filter((x) => x.isDir).length;
  const summary = escapeHtml(`${tn(lang, 'web.folders', dirs)}, ${tn(lang, 'web.files', all.length - dirs)}`);

  // Works as a plain form without JS; app.js upgrades it to per-file progress bars.
  const uploadHtml = uploadUi
    ? `<form class="upload" method="post" enctype="multipart/form-data" data-max-upload="${uploadUi.maxBytes}" data-limit="${escapeHtml(uploadUi.label)}">
<input class="upload-input" type="file" name="file" multiple required aria-label="${tx('web.chooseFiles')}">
<button class="upload-btn" type="submit">${tx('web.upload')}</button><span class="upload-hint">${tx('web.maxPerFile', { limit: uploadUi.label })}</span></form>
<ul class="uploads" id="uploads" aria-live="polite"></ul>${clientStrings(lang)}`
    : '';

  return page(
    levels.at(-1).name,
    `<nav class="crumbs" aria-label="${tx('web.breadcrumb')}">${crumbHtml}</nav>
${uploadHtml}
<div class="toolbar"><input id="filter" class="filter" type="search" placeholder="${tx('web.filter')}" aria-label="${tx('web.filter')}" hidden>
<span class="sort">${tx('web.sort')} ${sortLink('name', tx('web.sortName'))} ${sortLink('size', tx('web.sortSize'))} ${sortLink('date', tx('web.sortDate'))}</span></div>
${all.length ? `<ul class="list" id="list">${rows}</ul><p class="empty" id="no-match" hidden>${tx('web.noMatch')}</p>` : `<p class="empty">${tx('web.emptyFolder')}</p>`}
${pager}<p class="summary">${summary}</p>`,
    lang
  );
}

module.exports = {
  renderShareList,
  renderFolder,
  parseListQuery,
  sortEntries,
  isHidden,
  formatSize,
  PAGE_SIZE,
};
