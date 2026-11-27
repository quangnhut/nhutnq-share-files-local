'use strict';

// IPC for the URL list (plan 04).

const { ipcMain, shell, BrowserWindow } = require('electron');
const IPC = require('../shared/ipc-channels');
const { getLanUrls, createUrlWatcher } = require('./network');

/** @param {{ getPort: () => number | null }} deps  port while running, else null */
function registerNetworkIpc({ getPort }) {
  createUrlWatcher({
    getPort,
    onChange: (urls) => {
      for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.NETWORK_URLS_CHANGED, urls);
    },
  });

  ipcMain.handle(IPC.NETWORK_URLS, () => {
    const port = getPort();
    return port ? getLanUrls(port) : [];
  });

  // Only URLs the app is showing right now (or localhost for the no-network case) may be opened.
  ipcMain.handle(IPC.OPEN_EXTERNAL, (_e, url) => {
    const port = getPort();
    if (!port || typeof url !== 'string') return false;
    const allowed = new Set([...getLanUrls(port).map((u) => u.url), `http://localhost:${port}`]);
    if (!allowed.has(url)) return false;
    shell.openExternal(url);
    return true;
  });
}

module.exports = { registerNetworkIpc };
