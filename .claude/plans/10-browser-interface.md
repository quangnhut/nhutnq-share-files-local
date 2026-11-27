# 10 — Clean browser interface

**Depends on:** 03  ·  **Milestone:** M2

> README: *Devices on the network get a polished folder-listing page — click a folder to browse, click a file to download. Works on any browser, any OS, no app needed on the client.*

## Goal
Fast, mobile-first, server-rendered HTML pages for the share list, folder browsing and file download. They work with JavaScript off, and load nothing from the internet.

## Routes
| Method | Path | Result |
|---|---|---|
| GET | `/` | Share list (cards: name + item count) |
| GET | `/s/<id>/` and `/s/<id>/<dir>/` | Directory listing |
| GET/HEAD | `/s/<id>/<file>` | Download (`?inline=1` → view in browser for images/video/PDF/text) |
| GET | `/_assets/app.css`, `/_assets/app.js` | Bundled from `src/web/`, long cache with version query |
| GET | `/favicon.ico` | App icon |
| POST | `/s/<id>/<dir>/` | Upload (plan 11) |

A directory URL without a trailing slash gets a 301 to add it.

## Listing page
- Header: `nhutnqShareFiles`, then a breadcrumb `Home / Movies / 2024`.
- Rows: icon by type (folder, video, audio, image, doc, archive, other; inline SVG), name, size, modified date. Folders first, then natural sort (`Intl.Collator(undefined, { numeric: true })`).
- Sort by name, size or date with `?sort=name|size|date&order=asc|desc` (server-side, so it works without JS). Hidden/system entries are skipped by name, with no native module: dot-files, `desktop.ini`, `Thumbs.db`, `$RECYCLE.BIN`, `System Volume Information`, `pagefile.sys`, `hiberfil.sys`.
- Optional JS (progressive enhancement only): an instant filter box, and the upload widget (plan 11).
- Responsive: single column with large tap targets under 600 px, table layout above. Light/dark via `prefers-color-scheme`.
- Large folders (10k+ entries): use `fs.promises.opendir` streaming, and paginate at 1000 rows (`?page=`).

## Downloads (`download.js`)
- `Content-Type` from a small built-in extension map (no dependency), defaulting to `application/octet-stream`.
- `Content-Length`, `Last-Modified`, `ETag` (`size-mtime`), `Accept-Ranges: bytes`. Single `Range` → 206, invalid range → 416. Handles `If-None-Match` → 304.
- `Content-Disposition: attachment; filename*=UTF-8''…` (or `inline` with `?inline=1`).
- Streamed with `pipeline` through the stats byte counter (plan 06). Client aborts are handled without errors.
- Video seeking works on iOS Safari and Android Chrome (needs correct Range support).

## Security
All of `file-server-security.md`: path resolution through `safe-path.js`, HTML escaping, CSP header, generic errors.

## Steps
- [x] `safe-path.js` + exhaustive traversal tests (done in plan 03). Plan 03 also left a bare `listing.js` / `download.js` / `html.js` to build on.
- [x] `router.js` with the route table, 301 trailing slash, 404/405. `/favicon.ico` → 204 until plan 13 adds the icon
- [x] `listing.js` (template literal + `escapeHtml`), sorting, hidden-file filter, pagination + tests. Share list shows item counts or "Not available"
- [x] `download.js` with Range/ETag/304 + tests (full, range, suffix range, invalid range, HEAD, If-Range, offsets past 4 GiB). **Security addition:** `?inline=1` only for script-free types (images except SVG, audio/video, PDF, plain text); HTML/SVG/XML/JS are always attachments (`mime.js`)
- [x] `src/web/app.css` and `app.js` (filter only, accent-insensitive), icons as an inline SVG sprite; assets served from memory with a content-hash `?v=` and a 1-year cache
- [ ] Mobile check on a real phone. Done in Chrome mobile emulation (390×844, touch); **still needs a real iPhone/Android**, including playing a real 4 GB video with seeking

## Acceptance criteria
- iPhone Safari and Android Chrome can browse 3 levels deep and download a file
- A 4 GB video plays and seeks in the phone browser via `?inline=1`
- A Unicode name like `Ảnh gia đình 2024.jpg` lists, downloads and saves with the correct name
- Lighthouse on the listing page: no external requests, performance ≥ 90 on mobile
- The page works with JavaScript disabled
