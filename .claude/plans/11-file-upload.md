# 11 — File upload (max 5000 MB)

**Depends on:** 10  ·  **Milestone:** M4

> Product requirement: *Max upload size = 5000 MB, LAN only.*

## Goal
From the browser page, devices can upload one or more files (each up to **5000 MB**) into the folder they're viewing, with a progress bar. Files are streamed to disk, never held in memory, and nothing existing is overwritten.

## Design
### Limit
- `MAX_UPLOAD_BYTES = 5000 * 1024 * 1024` (5,242,880,000 bytes) in `src/shared/constants.js`. It's shown to users as "5000 MB" (about 4.88 GiB).
- Applies **per file**. A request may carry up to 20 files.

### Server (`upload.js`)
- Route: `POST /s/<id>/<dir>/` with `multipart/form-data`. 403 if `settings.allowUpload` is false.
- Early reject: if `Content-Length` > `MAX_UPLOAD_BYTES * 20 + 1 MB` (multipart overhead), or the client's `X-File-Size` header is over the limit → **413** before reading the body.
- `busboy({ headers, limits: { fileSize: MAX_UPLOAD_BYTES, files: 20, fields: 5 } })`.
- For each file:
  1. Sanitise the name: `path.basename`, NFC-normalise, strip `<>:"/\|?*` and control chars, trim trailing dots/spaces, reject reserved names (`CON`, `NUL`, …), and fall back to `upload` if empty.
  2. Resolve the target dir through `safe-path.js`. It must exist and be a directory.
  3. Write to `<name>.<random>.part` with `fs.createWriteStream(…, { flags: 'wx' })` via `pipeline`, counting bytes for stats (plan 06).
  4. On `limit` (busboy `file.truncated`): destroy the stream, delete the `.part` file, and answer **413** `{ error: 'File exceeds 5000 MB limit' }`.
  5. On success: pick a free final name (`name.ext`, then `name (1).ext`, …) and `fs.rename`, which is atomic on the same volume.
- Client abort / server stop: `req.on('aborted')` and `close` delete every unfinished `.part` file.
- Free-space check: if `fs.statfs` (Node ≥ 18.15) shows less free space than `Content-Length`, return **507** before reading.
- Response: `201 { files: [{ name, size }] }` (JSON for the JS widget), or a 303 redirect back to the folder for the no-JS form.
- Timeouts: `requestTimeout = 0` (plan 03). A 5 GB upload on slow Wi-Fi can take more than 10 minutes.

### Browser UI
- No-JS fallback: `<form method="post" enctype="multipart/form-data"><input type="file" name="file" multiple>`.
- With JS: an "Upload" button plus drag & drop onto the page. One `XMLHttpRequest` per file, so `upload.onprogress` drives a progress bar (percent, MB/s, ETA), with a ✕ cancel button (`xhr.abort()`).
- Client-side pre-check: `file.size > MAX_UPLOAD_BYTES` → show "Too large (max 5000 MB)" immediately, without uploading. The limit is passed to the page in a `data-max-upload` attribute.
- After all files finish, refresh the listing.
- When uploads are disabled, the button is hidden and the page shows nothing about uploads.

### Desktop UI
- Settings: an "Allow uploads from other devices" toggle (default on, see open question 1 in `00-overview.md`).
- Optional toast in the app: "Received IMG_2041.jpg (4.2 MB) from 192.168.1.33".

## Steps
- [x] `npm i busboy` (1.6.0; only dependency `streamsearch`; `defParamCharset: 'utf8'` so Unicode filenames survive)
- [x] `sanitizeFileName` + `uniqueName` + tests (Windows reserved names, Unicode, collisions). `uniqueName` became `reserveName`: it creates the final name with `wx` (race-free), then the `.part` is renamed over that placeholder. Leading dots are stripped from uploads, and `.part` files are named `.<name>.<rand>.part` so listings hide them
- [x] `upload.js` + `test/server/upload.test.js` (also: 507 low disk, X-File-Size early 413, 303 for no-JS, 400s, CSRF):
  - small file uploads and lands with the correct content
  - same name twice → `a.txt`, `a (1).txt`
  - oversize: use a test-only override of the limit (inject `maxBytes: 1024`) → 413 and **no file or .part left**
  - client abort mid-upload → no `.part` left
  - `../` in filename → stays inside the target dir
  - `allowUpload: false` → 403
- [x] Upload widget in `src/web/app.js` + no-JS form
- [x] Settings toggle + IPC (applies immediately, no restart). Optional "Received … from …" toast in the app: **not done**
- [x] Manual 4.9 GB upload (curl over the LAN IP, same machine) and a 5001 MiB file rejected client-side (Chrome). **Still to do over real Wi-Fi from a phone/laptop**

**Security addition:** uploads must be same-origin (`Origin` = `http://<Host>`, `Sec-Fetch-Site` = `same-origin` when sent), so another website can't post into a share through a phone's browser (CSRF).

## Acceptance criteria
- A 4.9 GB file uploads from a phone or laptop over Wi-Fi, and its hash matches (`certutil -hashfile` / `sha256sum`)
- A 5001 MB file is refused before upload starts (JS) or with 413 (no JS), leaving nothing on disk
- The app's memory stays flat (under 50 MB growth) during a 4.9 GB upload
  - **Measured: 52–66 MB growth, the same for 1 GB and 4.9 GB and at 1 GB/s or 60 MB/s; JS heap stays 6–7 MB.** Bounded (no leak, no per-byte buffering) but over the 50 MB figure. Proposed rewording: "memory doesn't grow with file size (bounded, ≈ 60 MB working set)"
- Cancelling halfway leaves no partial file
- Existing files are never overwritten
