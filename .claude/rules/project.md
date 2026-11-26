# Project: nhutnqShareFiles

A Windows desktop app (Electron) that serves chosen folders to devices on the same Wi-Fi/LAN.
Users pick folders, click **Start Server**, then open the shown URL on any phone, tablet or laptop to browse, download and upload files.

## Fixed product decisions
- App name: **nhutnqShareFiles** (`productName`, window title, tray tooltip, installer, `appId: com.nhutnq.sharefiles`).
- Target OS: Windows 10/11 x64. Development can happen on Linux/macOS, but nothing may depend on them.
- **LAN only, 100% private, no cloud.** See [lan-only-privacy.md](lan-only-privacy.md).
- **Max upload size: 5000 MB** (`MAX_UPLOAD_BYTES = 5000 * 1024 * 1024`), defined once in `src/shared/constants.js`.
- Default port 3000, auto-fallback 3000–3019, user-configurable 1024–65535.

## Stack
- Electron (main + preload + renderer), plain JavaScript (CommonJS), no frontend framework.
- HTTP server: Node's built-in `http` module. No Express.
- Upload parsing: `busboy` (streams to disk, never buffers a whole file in memory).
- Tests: `node:test` + `node:assert`. Lint: ESLint. Format: Prettier.
- Packaging: `electron-builder` → NSIS installer + portable exe.

## Layout
```
src/
  shared/constants.js     app name, ports, upload limit
  main/                   Electron main process (Node)
    main.js               lifecycle, window, IPC wiring
    tray.js               system tray
    settings.js           JSON settings in app.getPath('userData')
    server/               file server, no Electron imports (testable in plain Node)
      server.js           start/stop, port fallback
      router.js           URL → handler
      lan-guard.js        private-IP + Host header checks
      safe-path.js        share-id + relative path → absolute path, traversal-safe
      listing.js          HTML directory pages
      download.js         streamed downloads with Range
      upload.js           busboy upload, 5000 MB limit
      stats.js            devices / speed / uptime
    network.js            network interfaces → URLs
  preload/preload.js      contextBridge API (window.api)
  renderer/               desktop UI (index.html, renderer.js, styles.css)
  web/                    static assets for the browser page (served by the server, inlined CSS/JS)
test/                     node:test files, mirroring src/
```

## Plans
Feature plans live in `.claude/plans/`. Read `00-overview.md` first, then the plan for the feature you're working on. Tick its checklist as steps land.
