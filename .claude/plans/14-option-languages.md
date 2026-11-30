# 14 — Languages (Vietnamese / English) + intro screen

**Depends on:** 03, 06, 07, 09, 10, 11  ·  **Milestone:** M6 Localisation

> Request (2026-11-30): two languages, Vietnamese and English. **Vietnamese is the default.** English uses a USA flag icon. The app introduces its main features and shows step-by-step usage. No GitHub link; the author shows as **Nhutnq**.

## Goal
Every user-facing string in the desktop window, the tray and the browser page shows in Vietnamese by default, or in English after one click on a flag. A new **Intro** screen explains what the app does, how to use it step by step, and who made it.

## Decisions (confirmed by the user, 2026-11-30)
1. **The browser page follows the PC's language.** Phones get pages in whatever language the PC user picked. There's no separate switch on the phone, which keeps the server stateless.
2. **Vietnamese uses a Vietnam flag 🇻🇳** next to the USA flag 🇺🇸, so the switch reads as two flags.
3. **The Intro opens automatically on first launch.** After that, it's behind a `?` button in the header.
4. **The installer (NSIS) stays English.** It's out of scope, see below.
5. **Existing installs also switch to Vietnamese.** A `settings.json` without `language` loads as `vi`.

## Design

### Dictionary: `src/shared/i18n.js`
- `STRINGS = { vi: {...}, en: {...} }`, with flat keys such as `server.start`, `settings.port.help` and `upload.tooBig`.
- `t(lang, key, vars)` fills `{name}` placeholders and falls back to `vi`, then to the key itself. It never throws.
- `LANGUAGES = ['vi', 'en']` and `DEFAULT_LANGUAGE = 'vi'`.
- It loads both as CommonJS and as a renderer `<script>` (`globalThis.i18n`), using the same pattern as `validate.js` and `format.js`.
- The app name `nhutnqShareFiles` is never translated.

### Settings
- `language: 'vi'` goes in `DEFAULTS` in `settings.js`.
- `validateSettingsPatch` accepts `language` only when it's one of `LANGUAGES`, and rejects anything else.
- A change is broadcast on the existing `settings:changed` event, so the window, the tray and the server all pick it up live.

### Flag switch (desktop header)
- Two buttons in the header: 🇻🇳 `VI` and 🇺🇸 `EN`.
  - `aria-pressed` marks the active one.
  - Each has a `title` of "Tiếng Việt" / "English".
- The flags are **inline SVG** in `src/renderer/flags.js` (or directly in `index.html`), so there's no emoji font dependency and no remote image (LAN-only rule). Simplified shapes are fine:
  - VN: a red field with a yellow star.
  - US: 13 stripes and a blue canton with no individual stars.
- One click saves the setting and re-renders the UI right away, with no restart.

### Desktop renderer
- Static text in `index.html` gets `data-i18n="key"` (plus `data-i18n-title`, `data-i18n-aria-label` and `data-i18n-placeholder` where needed).
- `applyLanguage(lang)` walks the page and sets the text.
- Dynamic strings (toasts, status, errors, stats labels, folder card buttons) call `t()` in `folders.js`, `server.js`, `settings.js`, `stats.js`, `toast.js`, `urls.js` and `drop.js`.
- `<html lang>` is updated as well.
- Number and size formatting stays as it is (`format.js`). Only labels change.

### Tray
- `tray-model.js` takes `lang` and returns translated labels and tooltip. It stays pure and tested.
- The balloon "still running in the tray" is translated.

### Browser page (served to phones)
- `createRouter` takes a `getLanguage()` dependency, wired from settings in `server-control.js`.
- `listing.js`, `html.js`, the router's error pages and `upload.js` reply messages use `t()`, and `<html lang="vi|en">` is set.
- `src/web/app.js` (filter placeholder, upload widget, progress and errors) reads its strings from a `<script type="application/json" id="i18n">` block that the server writes into the page.
  - That's a data block, not script, so the strict CSP (`script-src 'self'`) is unchanged.
  - The `app.js` content hash also stays fixed.
- JSON upload errors are translated server-side, in the same language as the page.

### Intro screen
- A `<dialog id="intro-dialog">` in the desktop window. It opens on first launch (`introSeen: false` in settings) and from a `?` header button.
- Content, all of it translated:
  1. **What it does.** One paragraph: turn this PC into a fast file server on your Wi-Fi. LAN only, 100% private, no cloud.
  2. **Main features.** A short list:
     - share several folders
     - one-click Start/Stop
     - automatic network URLs
     - drag & drop folders
     - upload up to 5000 MB per file (off by default)
     - live stats
     - keeps running in the tray
  3. **How to use it, step by step:**
     1. Add a folder (button or drag & drop).
     2. Click **Start Server**.
     3. On your phone, join the same Wi-Fi and open the URL shown.
     4. Browse and download. Turn on uploads in Settings if you want to send files to the PC.
     5. Closing the window keeps the server in the tray. Use the tray's **Quit** to stop it.
     6. When Windows Firewall asks, allow **Private networks** only.
  4. **Author: Nhutnq**, plus the app version. **No GitHub or other links.**
- A "Got it" button closes the dialog and sets `introSeen: true`.

## Steps
- [x] `src/shared/i18n.js` with `t()`, `LANGUAGES`, `DEFAULT_LANGUAGE`, and full `vi` + `en` dictionaries
- [x] Settings: `language` (default `vi`) and `introSeen`; validation in `validate.js`
- [x] Desktop: `data-i18n` attributes, `applyLanguage`, `t()` in every renderer module, `<html lang>`
- [x] Flag switch with inline SVG flags, saved to settings, live re-render
- [x] Tray: `tray-model.js` takes `lang`; the balloon is translated; it updates on `settings:changed`
- [x] Browser page: `getLanguage` into the router; listing, error pages and upload replies translated; JSON i18n block for `app.js`
- [x] Intro dialog: first-launch auto-open, `?` button, features, steps, "Author: Nhutnq", no links
- [x] README: mention the language switch and that Vietnamese is the default
- [x] Add this plan to the table in `00-overview.md`

**Notes from the build:**
- `applyLanguage` lives in `src/renderer/lang.js`, which provides `window.lang.t / tn / onChange`. Each panel re-renders when the language changes. The body stays hidden until the saved language is applied, so text never flashes in the wrong language.
- Main still produces English error text internally. The UI translates by code instead: share errors use their `code`, and a server start failure carries `errorCode` + `errorPorts` (`i18n.serverError`).
- Not translated, on purpose:
  - The LAN guard's `403 Forbidden: LAN access only`, which is answered before routing, to devices outside the LAN.
  - The browser's own file-picker text ("Choose Files"), which follows the phone's language setting.
- **Still to check on Windows:** the tray menu, tooltip and balloon in both languages. Linux can't script the tray, so this rests on `tray-model` unit tests.

## Tests (`node:test`)
- `i18n.test.js`:
  - `vi` and `en` have **exactly the same keys**, and each key uses the same `{placeholders}` in both languages.
  - `t()` fills placeholders, falls back to `vi`, then to the key, and never throws on an unknown language.
- `validate.test.js`: `language: 'vi' | 'en'` is accepted; `'fr'`, `''`, `1` and `null` are rejected.
- `settings.test.js`: the default is `vi`; an old file without `language` loads as `vi`.
- `tray-model.test.js`: labels and tooltip in both languages.
- Server (real server on port 0):
  - The folder page in `vi` has `<html lang="vi">` and Vietnamese labels; after switching, it's in `en`.
  - The upload 413 JSON error is translated.
  - The i18n JSON block is present.
  - The CSP header is unchanged.
- A Unicode check: Vietnamese diacritics (e.g. `Thư mục`) come through as UTF-8 in HTML and JSON.

## Acceptance criteria
- A fresh install opens in Vietnamese, with the Intro dialog on top.
- Clicking 🇺🇸 switches the window, tray menu, tooltip and the phone's next page load to English, with no restart. Clicking 🇻🇳 switches back.
- The choice survives an app restart.
- No English string is left in Vietnamese mode, and vice versa (checked by key parity plus the manual pass below).
- The Intro shows the features, the 6 steps, and "Author: Nhutnq", with no external links.
- The `lan-only-check` hook stays quiet: flags are inline, no fonts or images are fetched, and the CSP is unchanged.
- `npm test` and `npm run lint` pass.

## Manual verification
1. Delete `settings.json`, then run `npm run dev`. The app is in Vietnamese and the Intro is showing. Click "Got it", restart, and the Intro doesn't reappear.
2. Click 🇺🇸. Check the header, folders, server panel, URLs, stats bar, Settings dialog, toasts and Intro (`?`) are all English.
3. Open the tray menu and hover the tooltip: both are English. Switch back to 🇻🇳 and check again.
4. Start the server. On a phone, load the folder page in each language, try an upload over the limit, and check the error message language.
5. Check that long Vietnamese labels don't overflow buttons at the smallest window size and on a 360 px phone width.

## Out of scope
- An NSIS installer in Vietnamese.
- More than two languages.
- A separate language switch on the phone's page.
- Auto-detecting the OS language (the default is always Vietnamese, as requested).
