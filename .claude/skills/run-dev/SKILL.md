---
name: run-dev
description: Start nhutnqShareFiles in development mode and check it works, from the Electron window and from another device or curl. Use when asked to run, launch, try or screenshot the app.
---

# Run the app in development

## Start
```bash
npm install          # first time only
npm run dev          # electron . with NODE_ENV=development
```
On a headless Linux box Electron can't open a window. Run `xvfb-run -a npm run dev`, or test only the server:
```bash
node scripts/serve-dev.js <folder> [port]   # starts src/main/server/server.js without Electron
```

## Check the desktop UI
1. Add a folder (button or drag & drop). It appears in the list.
2. Click **Start Server**. The button turns into **Stop Server**, and one URL appears per network interface.
3. The stats bar shows devices 0, speed 0 B/s, and an uptime that keeps ticking.
4. Close the window. The app stays in the tray, and the tray tooltip says the server is running.

## Check from the network
Use the URL the app shows (e.g. `http://192.168.1.20:3000`):
```bash
curl -s http://<ip>:<port>/ | head                              # share list HTML
curl -sI http://<ip>:<port>/s/<shareId>/<file>                  # 200 + Content-Length
curl -s -r 0-99 -o /dev/null -w '%{http_code}\n' http://<ip>:<port>/s/<shareId>/<file>   # 206
curl -s -F "file=@small.txt" http://<ip>:<port>/s/<shareId>/        # upload (POST to a folder URL)
```
Then open the URL on a real phone on the same Wi-Fi.

Report what you checked, and anything you couldn't check (e.g. no display, no second device).
