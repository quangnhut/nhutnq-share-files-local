# 02 — Multi-folder sharing

**Depends on:** 01  ·  **Milestone:** M2

> README: *Add as many folders as you like — Movies, Music, Documents, whatever. Each folder gets its own browsable route on the network page.*

## Goal
Users can add, rename and remove any number of shared folders. Each one gets a stable route `/s/<shareId>/` on the server.

## Design
- **Share model:** `{ id, name, path }`
  - `id`: 6 random base36 chars (`crypto.randomBytes`), unique, stable across restarts. It hides the real disk path from clients.
  - `name`: defaults to the folder's basename (`D:\` → `D`). Editable. Must be unique: add ` (2)` on a clash.
  - `path`: absolute and normalised. Duplicate paths are rejected, case-insensitive on Windows.
- **Main process (`shares.js`):** `listShares()`, `addShare(path)`, `renameShare(id, name)`, `removeShare(id)`. Validate that the path exists and is a directory. Persist through `settings.js`.
- **IPC:** `shares:list`, `shares:add` (takes a path, or `null` to open `dialog.showOpenDialog({ properties: ['openDirectory', 'multiSelections'] })`), `shares:rename`, `shares:remove`. Push `shares:changed` after every change.
- **Live server:** the router reads shares from a getter on every request, so add/remove takes effect immediately without a restart. A removed share returns 404 straight away.
- **Missing folder** (USB unplugged): the list shows a "⚠ not found" badge, and the server returns 404 for that share. It isn't removed automatically.
- **Renderer:** a list of cards (icon, name, path, ✎ rename, ✕ remove) and an **Add folder** button. An empty state reads "Add a folder to start sharing".

## Steps
- [x] `src/main/shares.js` + `test/main/shares.test.js` (add, duplicate path, case-insensitive duplicate, non-directory, rename clash, remove)
- [x] IPC handlers + preload API (`api.shares.*`). `shares:add` returns `{ added, skipped }`, so plan 05 can reuse it for drops.
- [x] Renderer folder list, add button with dialog, inline rename, remove with confirm
- [x] "Not found" badge (check `fs.stat` on list)
- [x] `shares.getShares()` sync getter exposed (reads an in-memory cache updated on every change). **Plan 03:** pass it to the server, and verify the "removed share → 404 without restart" criterion there.

## Acceptance criteria
- Adding 3 folders shows 3 cards, and they're still there after restarting the app
- Adding the same folder twice shows "Already shared" and doesn't create a duplicate
- With the server running, removing a share makes its URL return 404 without a restart
- Share ids never change after a restart

## Out of scope
Per-share permissions, nested share selection.
