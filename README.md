# nhutnq-share-files-local
App turns your Windows PC into a lightning-fast file server. Select a folder, click Start - and every phone, tablet, or laptop on your Wi-Fi can browse and download your files in seconds
- this app packs a full-featured local file server into a lightweight Electron app that stays out of your way.
- Multi-folder sharing
Add as many folders as you like — Movies, Music, Documents, whatever. Each folder gets its own browsable route on the network page.
- One-click server toggle
Hit Start Server and you're live. Hit it again to stop. The button turns into a Stop button while running — no ambiguity.
- Auto-detected network URLs
The app reads every active network interface (Wi-Fi, Ethernet, VMs) and shows you a clickable URL for each — copy with one click and paste on any device.
- Drag & drop folders
Drag any folder from Windows Explorer straight onto the app window. It's detected as a folder automatically — no dialog needed
- Live stats bar
A real-time bottom bar shows connected device count (unique IPs in the last 60 s), current network speed, and server uptime — all toggleable in Settings.
- System tray integration
Closing the window hides the app to the system tray — the server keeps running. The tray icon shows server status and lets you restore the window or quit cleanly.
- Auto port fallback
If port 3000 is taken, this app automatically tries 3001, 3002 … up to 3019. The URL shown always reflects the port actually in use — you never have to change anything.
- Configurable port
Prefer a specific port? Change it in Settings (any value 1024 – 65535). Applied the next time you start the server.
- Clean browser interface
Devices on the network get a polished folder-listing page — click a folder to browse, click a file to download. Works on any browser, any OS, no app needed on the client.
- Vietnamese & English
The app opens in Vietnamese. Click the 🇺🇸 EN flag in the header to switch to English (🇻🇳 VI switches back). The window, tray menu and the pages phones see all change at once, no restart. A **?** button opens a short intro: main features and how to use the app step by step.

## Install (Windows 10/11, 64-bit)
1. Download **`nhutnqShareFiles-Setup-<version>.exe`** (installer) or **`nhutnqShareFiles-<version>-portable.exe`** (no install, run from anywhere).
2. The app isn't code-signed yet, so Windows SmartScreen may warn: click **More info → Run anyway**.
3. No admin rights needed: it installs for your user only.
4. The first time you click **Start Server**, Windows Firewall asks for access. Allow it on **Private networks** only, never Public.
5. Uploads from other devices are **off by default**. To let phones add files, open ⚙ Settings and tick **Allow uploads from other devices**.
6. The app starts in **Vietnamese** and shows a short intro the first time. Click the 🇺🇸 **EN** flag at the top for English.

LAN only, 100% private: the app never connects to the internet, has no accounts, and sends no telemetry. Uninstalling keeps your settings unless you delete `%APPDATA%\nhutnqShareFiles`.

## Build from source
```bash
npm install          # also downloads Electron
npm run dev          # run the app
npm test             # run the tests
npm run dist:win     # build installer + portable exe into release/
```
`npm run dist:win` works on Windows. On Linux/macOS it needs [wine](https://www.winehq.org/) for the NSIS installer step.
