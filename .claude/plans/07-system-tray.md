# 07 — System tray integration

**Depends on:** 03  ·  **Milestone:** M4

> README: *Closing the window hides the app to the system tray — the server keeps running. The tray icon shows server status and lets you restore the window or quit cleanly.*

## Goal
The window's ✕ hides to the tray. The tray shows whether the server is running, and offers Open / Start-Stop / Quit. Quit stops the server cleanly.

## Design
- **`tray.js`** → `createTray({ onOpen, onToggleServer, onQuit })` → `{ update(status) }`.
- **Icons:** `assets/tray-idle.ico` (grey) and `assets/tray-running.ico` (green dot), 16/24/32 px inside the `.ico` for HiDPI.
- **Tooltip:** `nhutnqShareFiles — Stopped`, or `nhutnqShareFiles — Running on 192.168.1.20:3000 · 2 devices`.
- **Menu:**
  ```
  Open nhutnqShareFiles
  ─────────
  Start Server / Stop Server
  Copy URL            (only while running; copies the primary URL)
  ─────────
  Quit
  ```
- Left click / double click → show and focus the window.
- **Close behaviour:** `win.on('close', e => { if (!app.isQuitting) { e.preventDefault(); win.hide(); } })`. The first time it hides, show a balloon: "nhutnqShareFiles is still running in the tray". Track `trayHintShown` in settings.
- **Quit:** set `app.isQuitting = true` → `await server.stop()` (5 s timeout) → `tray.destroy()` → `app.quit()`. Also handle `before-quit` (e.g. Windows shutdown) the same way.
- Second instance launch → show the window (ties in with the single-instance lock from plan 01).

## Steps
- [x] Tray icons in `assets/`, drawn by `scripts/make-icons.js` (no dependencies; PNG 32 px + ICO 16/24/32/48 px)
- [x] `tray.js` + wiring in `main.js`. Tooltip/icon/menu logic is the pure, tested `tray-model.js`
- [x] Close-to-tray + one-time balloon (`displayBalloon` on Windows, a system notification elsewhere; `trayHintShown` in settings)
- [x] Clean quit path with server stop + timeout: one `before-quit` handler for tray Quit, Cmd+Q and `app.quit()`. Windows `query-session-end`/`session-end` let the window close so shutdown is never blocked
- [x] Tray updates on server status changes, and every 5 s for the tooltip device count

**Still to check on Windows:** the tray icon itself, the balloon, left/double-click to open, and that shutting down Windows isn't blocked. On this Linux dev box the tray menu isn't scriptable, so Quit was driven through `app.quit()` (the call the Quit item makes).

## Acceptance criteria
- Closing the window keeps the server reachable from the phone
- The tray icon is green while running and grey when stopped
- Tray → Quit closes the app, frees the port, and leaves no zombie `electron.exe`
- Shutting down Windows with the app running doesn't block shutdown

## Out of scope
macOS menu bar specifics, start-minimised option.
