# 13 — Windows packaging

**Depends on:** all  ·  **Milestone:** M5

> README: *A full-featured local file server in a lightweight Electron app that stays out of your way.*

## Goal
Produce `nhutnqShareFiles-Setup-<ver>.exe` (NSIS) and a portable exe for Windows x64, with the app icon, name and no update or telemetry hooks.

## Design
- `electron-builder` config in `package.json` → `"build"`:
  ```json
  {
    "appId": "com.nhutnq.sharefiles",
    "productName": "nhutnqShareFiles",
    "directories": { "output": "release" },
    "files": ["src/**", "assets/**", "package.json", "!**/*.test.js"],
    "asar": true,
    "win": {
      "target": [{ "target": "nsis", "arch": ["x64"] }, { "target": "portable", "arch": ["x64"] }],
      "icon": "assets/icon.ico"
    },
    "nsis": {
      "oneClick": false,
      "allowToChangeInstallationDirectory": true,
      "perMachine": false,
      "createDesktopShortcut": true,
      "shortcutName": "nhutnqShareFiles",
      "artifactName": "nhutnqShareFiles-Setup-${version}.${ext}"
    },
    "portable": { "artifactName": "nhutnqShareFiles-${version}-portable.${ext}" },
    "publish": null
  }
  ```
  `"publish": null` makes sure electron-builder doesn't generate update metadata or try to publish anywhere.
- Script: `"dist:win": "electron-builder --win"`.
- Icon: `assets/icon.ico` (16–256 px) plus the tray icons from plan 07.
- Size: exclude devDependencies (default), and `electronLanguages: ["en-US"]` to trim locales.
- Code signing: unsigned for now, so SmartScreen will warn. Document "More info → Run anyway". Signing is a later decision for the user.
- Per-user install, so no admin rights are needed. The firewall prompt still appears on first Start (plan 12).

## Steps
- [x] App icon set in `assets/`: `icon.ico` 16–256 px, `icon.png` 512 px and `favicon.ico`, drawn by `scripts/make-icons.js` (`npm run icons`). The browser page now serves the real favicon
- [x] `build` config + `dist:win` script (electron-builder 26.18.0, `"author": "nhutnq"`, `publish: null`)
- [ ] Build on Windows (or Linux + wine) → check artefact names
  - Done on Linux without wine up to the installer: `release/win-unpacked/nhutnqShareFiles.exe` with the right version info (ProductName/FileDescription/InternalName nhutnqShareFiles, 0.1.0, company nhutnq) and the 256 px icon; `app.asar` holds only `src/`, `assets/`, `package.json`, busboy and streamsearch; `en-US` locale only; no update metadata
  - **Blocked:** the NSIS step (installer and portable) needs wine on Linux. Run `npm run dist:win` on Windows, or install wine here
  - A Linux build of the same package (`--linux dir`) ran correctly from `app.asar`: server, folder page, CSS/JS, favicon, download; no outbound connections
- [ ] Smoke test on a clean Windows 10 and 11 VM: install, launch, share, phone download/upload, tray quit, uninstall (removes the app; `userData` is kept unless the user opts in)
- [x] README "Install" and "Build from source" sections

## Acceptance criteria
- Installer and portable exe both launch on clean Windows 10/11 x64 without admin rights
- The Start menu, taskbar, window title and tray all say **nhutnqShareFiles**
- No `latest.yml` or update metadata in `release/`
- During install and first run, a network monitor shows no outbound requests
