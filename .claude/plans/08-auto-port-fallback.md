# 08 — Auto port fallback

**Depends on:** 01  ·  **Milestone:** M2

> README: *If port 3000 is taken, the app automatically tries 3001, 3002 … up to 3019. The URL shown always reflects the port actually in use.*

## Goal
Start on the configured port. If it's busy, try the next ones up to 19 more. Report the port actually bound.

## Design
- **`server/listen.js`** → `listenWithFallback(server, { host: '0.0.0.0', startPort, attempts: PORT_FALLBACK_COUNT })` → `Promise<number>`.
  - Ports tried: `startPort … startPort + attempts - 1`, capped at 65535.
  - On `EADDRINUSE` or `EACCES` (Windows reserves port ranges via Hyper-V/WinNAT and returns EACCES), try the next port. Any other error rejects at once.
  - Remove the `error` listener after a successful listen.
  - All tried and failed → reject with `Error('Ports 3000–3019 are all in use. Choose another port in Settings.')`.
- The base port comes from settings (plan 09). The fallback range is always relative to it.
- `server.start()` resolves `{ port }`. That port feeds the URL list (plan 04), the tray tooltip (plan 07) and the status line.
- If fallback was used, the UI shows a subtle note: "Port 3000 was busy — using 3002".

## Steps
- [x] `listen.js` + `test/server/listen.test.js` (occupy 2 ports with dummy servers → gets the 3rd; all occupied → readable error; non-EADDRINUSE error rejects; cap at 65535; EACCES retried). The error has `code: 'PORTS_IN_USE'`.
- [ ] Use it in `server.start()`. Expose `requestedPort` and `port` in the status. → **done in plan 03** (`server.js` doesn't exist yet)
- [ ] Renderer note when `port !== requestedPort` → **done in plan 03** (needs the Start button)

Verified so far: with another process on 3000, `listenWithFallback` with the real defaults binds `0.0.0.0:3001` and serves requests.

## Acceptance criteria
- With another process on 3000, Start succeeds on 3001 and every URL shows `:3001`
- With 3000–3019 all busy, a clear error appears and the button returns to Start
- Tests use ports from a random high base so they don't clash with CI
