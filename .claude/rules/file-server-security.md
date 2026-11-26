---
paths:
  - "src/main/server/**"
  - "test/server/**"
---

# File server security rules

Any device on the Wi-Fi can send requests. Assume they're hostile.

## Paths
- Clients never send absolute paths. URLs are `/s/<shareId>/<relative/path>`. `shareId` is a short random id mapped to an absolute folder in settings.
- Resolve with `safe-path.js` only: decode once, reject NUL bytes, `path.resolve(root, rel)`, then require `resolved === root || resolved.startsWith(root + path.sep)`. Then compare `fs.realpath` the same way so symlinks/junctions can't escape.
- Compare case-insensitively on Windows (`process.platform === 'win32'`).
- Reject Windows device names (`CON`, `NUL`, `COM1`, …) and alternate data streams (`:` in a segment).

## Streams, not buffers
- Downloads: `fs.createReadStream` + `stream.pipeline`, with `Range` support (`206`, `416`). Never `readFile` a user file.
- Uploads: `busboy` with `limits: { fileSize: MAX_UPLOAD_BYTES, files: 20 }`. Reject early when `Content-Length > MAX_UPLOAD_BYTES` (`413`). Write to `<name>.part`, rename on success, delete on error, abort or `limit` event.
- Upload file names: `path.basename`, strip `<>:"/\|?*` and control chars, trim trailing dots/spaces, and never overwrite (append ` (1)`, ` (2)`, …).

## Responses
- Escape every file/folder name put into HTML (`& < > " '`).
- `Content-Disposition: attachment; filename*=UTF-8''<encoded>` for downloads.
- Errors return a generic message. Never echo absolute paths or stack traces to clients.
- `405` for any method other than GET/HEAD (and POST on upload routes).

## Tests are mandatory
Every change under `src/main/server/` adds or updates tests in `test/server/` for: traversal (`..`, `%2e%2e`, `..\\`, encoded backslash), non-private IP → 403, bad Host → 403, oversize upload → 413 with no file left behind.
