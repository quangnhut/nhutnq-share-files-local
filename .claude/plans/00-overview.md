# 00 — nhutnqShareFiles: overview & roadmap

## Product
A lightweight Electron app that turns a Windows PC into a fast LAN file server. Pick folders, click **Start**, and any phone, tablet or laptop on the same Wi-Fi can browse, download and upload files in a browser. Nothing to install on the client.

**Non-negotiables**
- App name `nhutnqShareFiles`
- LAN only, 100% private, no cloud (`.claude/rules/lan-only-privacy.md`)
- Max upload 5000 MB per file
- Windows 10/11 x64

## Architecture
```
┌──────────────── Electron main process (Node) ────────────────┐
│ main.js ── settings.js (userData/settings.json)               │
│    │  ├── tray.js                                             │
│    │  ├── network.js  (os.networkInterfaces → URLs)           │
│    │  └── server/ (no electron imports)                       │
│    │        server.js ─ router.js ─ lan-guard.js              │
│    │                     ├ listing.js  ├ download.js          │
│    │                     ├ upload.js   └ stats.js             │
│    │ IPC (invoke / send)                                      │
├────┴──────── preload.js  → window.api ───────────────────────┤
│ Renderer: folder list · Start/Stop · URLs · stats bar · settings │
└──────────────────────────────────────────────────────────────┘
          ▲ HTTP on 0.0.0.0:<port>, private IPs only
   Phones / tablets / laptops on the same Wi-Fi (any browser)
```

## Settings shape (`settings.json`)
```json
{
  "version": 1,
  "port": 3000,
  "shares": [{ "id": "k3f9a2", "name": "Movies", "path": "D:\\Movies" }],
  "stats": { "showDevices": true, "showSpeed": true, "showUptime": true },
  "allowUpload": false
}
```

## Plans & build order
| # | Plan | Depends on | Milestone |
|---|------|-----------|-----------|
| 01 | [Project scaffold](01-project-scaffold.md) | — | M1 Skeleton |
| 12 | [LAN-only privacy guard](12-lan-only-privacy.md) | 01 | M1 |
| 02 | [Multi-folder sharing](02-multi-folder-sharing.md) | 01 | M2 Core server |
| 08 | [Auto port fallback](08-auto-port-fallback.md) | 01 | M2 |
| 03 | [One-click server toggle](03-server-toggle.md) | 02, 08, 12 | M2 |
| 10 | [Clean browser interface](10-browser-interface.md) | 03 | M2 |
| 04 | [Auto-detected network URLs](04-network-urls.md) | 03 | M3 Desktop UX |
| 05 | [Drag & drop folders](05-drag-drop-folders.md) | 02 | M3 |
| 09 | [Configurable port](09-configurable-port.md) | 08 | M3 |
| 11 | [File upload (5000 MB)](11-file-upload.md) | 10 | M4 Upload & polish |
| 06 | [Live stats bar](06-live-stats-bar.md) | 03 | M4 |
| 07 | [System tray integration](07-system-tray.md) | 03 | M4 |
| 13 | [Windows packaging](13-windows-packaging.md) | all | M5 Release |
| 14 | [Languages (VI/EN) + intro](14-option-languages.md) | 03, 06, 07, 09, 10, 11 | M6 Localisation |

Work in the table's order. Each plan has **Steps** (tick as you go), **Acceptance criteria**, and **Manual verification**.

## Definition of done (every plan)
- `npm test` and `npm run lint` pass
- Plan checklist ticked, acceptance criteria verified
- No new outbound network call (the `lan-only-check` hook is quiet)
- README updated only if user-visible behaviour changed

## Decisions (2026-11-28)
1. **Uploads are off by default** (`allowUpload: false`). The user turns them on in Settings → "Allow uploads from other devices".
2. **No access PIN.** Anyone on the same Wi-Fi can browse, as the README describes.
3. **No auto-start with Windows.**
