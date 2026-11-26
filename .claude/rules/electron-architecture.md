---
paths:
  - "src/main/**"
  - "src/preload/**"
  - "src/renderer/**"
---

# Electron architecture rules

## Process boundaries
- **Main** owns everything with side effects: the HTTP server, the file system, settings, the tray, dialogs.
- **Renderer** is UI only. `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`. It talks to main only through `window.api` from the preload.
- **Preload** exposes a small, explicit API with `contextBridge.exposeInMainWorld('api', {...})`. Never expose `ipcRenderer` itself.
- `src/main/server/**` must not `require('electron')`, so it stays testable with plain `node --test`.

## IPC
- Use `ipcMain.handle` / `ipcRenderer.invoke` for request/response, and `webContents.send` for push events (`server:status`, `stats:update`).
- Channel names are `domain:action` and listed once in `src/shared/ipc-channels.js`.
- Validate every IPC argument in main (type, range, path exists and is a directory). The renderer isn't trusted either.

## Window & lifecycle
- Single instance: `app.requestSingleInstanceLock()`. A second launch focuses the existing window.
- Closing the window hides it to the tray (see plan 07). Only **Quit** from the tray or menu exits, and it stops the server first.
- Block navigation and new windows: `will-navigate` → prevent; `setWindowOpenHandler` → open LAN URLs with `shell.openExternal`, deny everything else.
- Desktop UI CSP: `default-src 'self'; style-src 'self' 'unsafe-inline'`.
