# 06 — Live stats bar

**Depends on:** 03  ·  **Milestone:** M4

> README: *A real-time bottom bar shows connected device count (unique IPs in the last 60 s), current network speed, and server uptime — all toggleable in Settings.*

## Goal
A slim bar at the bottom of the window, refreshed every second, shows **Devices**, **Speed** and **Uptime**. Each item can be hidden in Settings.

## Design
- **`server/stats.js`** (pure, clock injectable):
  - `recordRequest(ip)`: `lastSeen.set(normalizeIp(ip), now)`. Strip `::ffff:`.
  - `recordBytes(n, direction)`: add to `bytesOut`/`bytesIn` counters.
  - `snapshot()` → `{ devices, speedOut, speedIn, uptimeMs }`
    - `devices` = IPs with `now - lastSeen < DEVICE_WINDOW_MS` (60 s). Prune old entries.
    - speed = bytes over the last 2 s ÷ 2, using a 1 s bucket ring so the number doesn't jump around.
    - `uptimeMs` = `now - startedAt` (0 when stopped).
  - `reset()` on server start.
- **Byte counting:** wrap download streams with a `Transform` that calls `recordBytes(chunk.length, 'out')`. Count upload busboy chunks as `'in'`. Count real bytes, not `Content-Length`.
- **Push:** main sends `stats:update` every 1000 ms while running, and once with zeros on stop.
- **Renderer:** `● 3 devices · ↓ 12.4 MB/s ↑ 0 B/s · ⏱ 01:23:45`
  - `formatBytes` (B, KB, MB, GB, base 1024, 1 decimal place) and `formatDuration` (`hh:mm:ss`, `Xd hh:mm` past 24 h) live in `src/shared/format.js` and are tested.
  - Hidden items come from `settings.stats.show*`. If all are hidden, the bar is hidden.
- **Settings panel:** three checkboxes, applied instantly (no restart).

## Steps
- [x] `stats.js` + `test/server/stats.test.js` (fake clock: device expiry at 60 s, speed window, uptime, IPv4-mapped normalisation)
- [x] `format.js` + tests (loads as CommonJS and as a renderer `<script>`, like `validate.js`)
- [x] Hook stats into the router (requests) and the download/upload streams (bytes). Only requests the LAN guard allows count as devices; uploads count file bytes, not multipart framing
- [x] 1 s push loop in main, started/stopped with the server
- [x] Renderer bar + Settings toggles. Toggles apply on **Save** (no restart), like the other settings; main broadcasts `settings:changed` so the bar updates live

## Acceptance criteria
- A phone opening the page makes Devices go to 1, and it drops back to 0 about 60 s after the phone goes idle
- Downloading a large file over Wi-Fi shows a steady speed close to what the phone reports
- Uptime counts from Start and resets on Stop → Start
- Unticking "Show speed" hides it immediately and the setting survives a restart
