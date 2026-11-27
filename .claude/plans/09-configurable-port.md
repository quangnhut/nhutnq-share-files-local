# 09 — Configurable port

**Depends on:** 08  ·  **Milestone:** M3

> README: *Prefer a specific port? Change it in Settings (any value 1024 – 65535). Applied the next time you start the server.*

## Goal
A Settings field for the base port, validated to 1024–65535 and saved. It's used on the next Start and doesn't restart a running server.

## Design
- **Settings panel** (a modal or slide-over from a ⚙ button in the header). It holds this field and the stats toggles from plan 06 and the upload toggle from plan 11.
- **Field:** `<input type="number" min="1024" max="65535" step="1">`, default 3000, with a "Reset to default" link.
- **Validation in both places:**
  - Renderer: show an inline error and disable Save if the value isn't an integer in range.
  - Main (`settings:set`): reject non-integers or out-of-range values, so a bad value can never be stored.
- **Applying:** saving while running shows "Port change applies next time you start the server" next to the field, plus a small "Restart now" button that runs Stop → Start.
- Fallback (plan 08) still applies relative to the chosen port, e.g. 8080 → 8080…8099.

## Steps
- [x] `validatePort` in `src/shared/validate.js` + tests (1023 ✗, 1024 ✓, 65535 ✓, 65536 ✗, `"3000"` string → coerce or reject consistently, 3000.5 ✗) Digit-only strings are coerced. The file also loads as a plain `<script>` (`window.validate`), so renderer and main share one implementation
- [x] `settings:get` / `settings:set` IPC with main-side validation
- [x] Settings panel UI + "applies next start" notice + Restart now
- [x] `server.start()` reads the port from settings at start time (already wired in plan 03 as `getPort: () => settings.load().port`; verified here)

## Acceptance criteria
- Setting 8080 and restarting the server makes the URLs show `:8080`
- Entering 80 or 70000 shows an inline error and saves nothing
- Changing the port while running doesn't drop current connections until the user restarts
- The value survives an app restart
