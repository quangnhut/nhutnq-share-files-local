# 01 — Project scaffold

**Depends on:** —  ·  **Milestone:** M1

## Goal
An empty but correctly hardened Electron app named **nhutnqShareFiles** that opens a window, with test, lint and format tooling in place.

## Design
- `package.json`: `"name": "nhutnq-share-files"`, `"productName": "nhutnqShareFiles"`, `"main": "src/main/main.js"`.
- Scripts: `dev` (`electron .`), `test` (`node --test test/`), `lint` (`eslint .`), `format` (`prettier --write .`), `dist:win` (added in plan 13).
- Dev dependencies: `electron`, `eslint`, `prettier`. Runtime dependency added later: `busboy` (plan 11).
- `src/shared/constants.js`:
  ```js
  module.exports = {
    APP_NAME: 'nhutnqShareFiles',
    APP_ID: 'com.nhutnq.sharefiles',
    DEFAULT_PORT: 3000,
    PORT_FALLBACK_COUNT: 20,          // 3000..3019
    PORT_MIN: 1024, PORT_MAX: 65535,
    MAX_UPLOAD_BYTES: 5000 * 1024 * 1024, // 5000 MB
    DEVICE_WINDOW_MS: 60_000,
  };
  ```
- `src/shared/ipc-channels.js`: one frozen object holding all channel names.
- `BrowserWindow`: 900×640 (min 720×520), `title: APP_NAME`, `webPreferences: { preload, contextIsolation: true, nodeIntegration: false, sandbox: true }`.
- Single-instance lock. Navigation blocked (see `electron-architecture.md`).
- `settings.js`: load/save JSON in `app.getPath('userData')`, merged over defaults, written atomically (write tmp, then rename), corrupt file → back it up and use defaults.
- `.gitignore`: `node_modules/`, `dist/`, `release/`, `out/`, `*.log`.

## Steps
- [x] `npm init`, install dev deps, add scripts
- [x] `constants.js`, `ipc-channels.js`
- [x] `settings.js` + `test/main/settings.test.js` (defaults, merge, corrupt file, atomic write). Inject the directory so it runs without Electron.
- [x] `main.js` with a hardened window, single-instance lock and navigation guard
- [x] `preload.js` exposing an empty `window.api`
- [x] `renderer/index.html` with CSP meta, `styles.css`, `renderer.js`: header "nhutnqShareFiles" and placeholder sections (Folders · Server · Stats)
- [x] ESLint + Prettier config, `.gitignore`
- [x] `scripts/serve-dev.js` placeholder (filled in plan 03)

## Acceptance criteria
- `npm run dev` opens a window titled **nhutnqShareFiles**
- A second `npm run dev` focuses the first window instead of opening another
- `npm test` and `npm run lint` pass
- In DevTools, `typeof require === 'undefined'` and `window.api` exists

## Out of scope
Any server logic or styling beyond a clean placeholder.
