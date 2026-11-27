# 03 — One-click server toggle

**Depends on:** 02, 08, 12  ·  **Milestone:** M2

> README: *Hit Start Server and you're live. Hit it again to stop. The button turns into a Stop button while running — no ambiguity.*

## Goal
One button starts and stops the HTTP server. Its label, colour and status always match the real server state.

## Design
- **`server/server.js`** exports `createFileServer({ getShares, getSettings, onEvent })` → `{ start(), stop(), status() }`.
  - `start()`: build the `http.Server`, wrap the handler in `lan-guard` (plan 12), listen with the port fallback (plan 08) on `0.0.0.0`. Resolves `{ port }`.
  - `stop()`: `server.close()`, call `closeAllConnections()` so keep-alive and in-progress downloads don't hold it open, abort uploads (so `.part` files get cleaned up). Resolves when fully closed.
  - Server timeouts: `requestTimeout = 0` (large uploads), `headersTimeout = 30s`, `keepAliveTimeout = 5s`.
- **State machine** in main: `stopped → starting → running → stopping → stopped`, plus `error` (message shown, button back to Start). Clicks during `starting`/`stopping` are ignored.
- **IPC:** `server:start`, `server:stop`, `server:status` (invoke). Push `server:status` with `{ state, port, startedAt, error }`.
- **Renderer button:**
  | State | Label | Style |
  |---|---|---|
  | stopped | ▶ Start Server | primary (green) |
  | starting | Starting… | disabled + spinner |
  | running | ■ Stop Server | danger (red) |
  | stopping | Stopping… | disabled |
  | error | ▶ Start Server + red error text | primary |
- Start with zero shares is allowed: the page shows "No folders shared yet". The button shows a hint, though.
- `scripts/serve-dev.js <folder> [port]` runs the server without Electron for curl testing.

## Steps
- [x] `server.js` start/stop/status + `test/server/server.test.js` (start on port 0, request, stop, port freed, stop while a download is streaming)
- [x] `router.js` skeleton: `/` → share list, `/s/:id/*` → listing/download (detailed in plan 10), else 404. Pulled forward from plan 10 because serving files needs it: `safe-path.js` + traversal tests, a bare `listing.js` and `download.js`
- [x] State machine + IPC in main
- [x] Renderer button bound to the pushed status
- [x] `scripts/serve-dev.js`
- [x] From plan 08: listen via `listenWithFallback` (`src/main/server/listen.js`), put `requestedPort` + `port` in the status, and show "Port 3000 was busy — using 3002" in the renderer
- [x] From plan 12: wrap the router in `withLanGuard`, keep `onReject` entries in a small in-memory list
- [x] From plan 02: pass `shares.getShares` to the server; verify a removed share returns 404 without a restart

## Acceptance criteria
- Click Start: the button becomes **Stop Server** within 1 s and the URL works from a phone
- Click Stop: the button becomes **Start Server**, the URL stops responding, and the port is immediately reusable
- Stopping during a 2 GB download ends it cleanly. The app doesn't hang.
- Error states (e.g. all ports busy) show a readable message

## Manual verification
Run `npm run dev` → add a folder → Start → open the URL on a phone → Stop → refresh the phone (connection refused).
