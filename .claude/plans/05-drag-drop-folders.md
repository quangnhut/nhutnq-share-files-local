# 05 — Drag & drop folders

**Depends on:** 02  ·  **Milestone:** M3

> README: *Drag any folder from Windows Explorer straight onto the app window. It's detected as a folder automatically — no dialog needed.*

## Goal
Dropping one or more folders anywhere on the window adds them as shares. Dropped files are ignored with a friendly note.

## Design
- **Getting the path:** with `contextIsolation` + `sandbox`, `File.path` is gone (Electron ≥ 32). The preload exposes `api.getPathForFile(file)` → `webUtils.getPathForFile(file)`.
- **Renderer:**
  - `dragenter`/`dragover` on `document` (call `preventDefault`) show a full-window overlay: "Drop folders to share". `dragleave` (counter-based, to avoid flicker) or `drop` hides it.
  - On `drop`: map `e.dataTransfer.files` → paths via `api.getPathForFile`, then call `api.shares.addMany(paths)`.
- **Main `shares:addMany`:** for each path, `fs.stat` → keep directories only. Returns `{ added: [...], skipped: [{ path, reason: 'not a folder' | 'already shared' | 'not found' }] }`.
- **Feedback:** a toast like "Added 2 folders · skipped 1 file".
- Stop Electron from navigating to a dropped file: the `will-navigate` guard from plan 01, plus `preventDefault` on `drop`.

## Steps
- [x] Preload `getPathForFile`
- [x] `shares.addMany` + tests (mix of dir, file, missing, duplicate). Lives in `shares.js`, and the existing `shares:add` channel uses it for both the folder picker (`null`) and drops (an array), so there is no second loop in IPC
- [x] Overlay + drop handling in the renderer. Hides on `dragleave` with `relatedTarget === null` (left the window / Esc), plus a 1 s no-`dragover` safety net. Counting enter/leave pairs got stuck on cancel
- [x] Toast component (reused by other plans)

## Acceptance criteria
- Dragging 2 folders from Explorer adds both, with no dialog
- Dragging a file shows "skipped: not a folder" and doesn't navigate the window
- Dragging a whole drive (`D:\`) works and is named `D`
- The overlay never gets stuck visible after a cancelled drag
