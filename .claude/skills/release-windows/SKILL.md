---
name: release-windows
description: Build the nhutnqShareFiles Windows installer and portable exe with electron-builder. Use when the user asks to package, build an installer, make a release or produce an .exe.
disable-model-invocation: true
---

# Build a Windows release

Follow `.claude/plans/13-windows-packaging.md` for the config details.

1. **Pre-flight:** `git status` is clean, `npm test` passes, and the `security-check` skill shows no FAIL.
2. **Version:** ask the user for the version if it isn't given, then run `npm version <x.y.z> --no-git-tag-version`.
3. **Build:**
   - On Windows: `npm run dist:win`
   - On Linux: `npm run dist:win` needs `wine` for NSIS. If wine is missing, say so and stop rather than half-building.
4. **Check the output** in `release/`:
   - `nhutnqShareFiles-Setup-<version>.exe` (NSIS) and `nhutnqShareFiles-<version>-portable.exe`
   - Size is reasonable (about 80–120 MB). Report the SHA-256 of each file (`sha256sum`).
5. **Smoke test** (on Windows): install, launch, start the server, open the URL from a phone, upload a small file, quit from the tray, uninstall.
6. Report the artefacts and checks. Don't upload them anywhere. Publishing is the user's call.
