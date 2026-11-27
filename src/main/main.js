'use strict';

const path = require('path');
const { app, BrowserWindow, ipcMain, session } = require('electron');
const { APP_NAME, APP_ID } = require('../shared/constants');
const IPC = require('../shared/ipc-channels');
const { createSettingsStore } = require('./settings');
const { installOutboundGuard } = require('./outbound-guard');
const { createShareManager } = require('./shares');
const { registerSharesIpc } = require('./shares-ipc');
const { createFileServer } = require('./server/server');
const { registerServerControl } = require('./server-control');
const { registerNetworkIpc } = require('./network-ipc');
const { registerSettingsIpc } = require('./settings-ipc');

app.setName(APP_NAME);
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

/** @type {BrowserWindow | null} */
let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 900,
    height: 640,
    minWidth: 720,
    minHeight: 520,
    title: APP_NAME,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false, // Electron downloads spellcheck dictionaries from a CDN otherwise
    },
  });

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => (win = null));
}

function focusWindow() {
  if (!win) return createWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

// The renderer may never navigate away or open new windows.
app.on('web-contents-created', (_event, contents) => {
  contents.on('will-navigate', (e) => e.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
});

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', focusWindow);

  app.whenReady().then(() => {
    session.defaultSession.setSpellCheckerEnabled(false);
    installOutboundGuard(session.defaultSession);

    const settings = createSettingsStore(app.getPath('userData'));
    settings.save(settings.load()); // creates the file with defaults on first run

    ipcMain.handle(IPC.APP_INFO, () => ({
      name: APP_NAME,
      version: app.getVersion(),
      platform: process.platform,
    }));
    ipcMain.handle(IPC.FIREWALL_TIP_GET, () => !settings.load().firewallTipDismissed);
    ipcMain.handle(IPC.FIREWALL_TIP_DISMISS, () => {
      settings.save({ ...settings.load(), firewallTipDismissed: true });
    });

    const shares = createShareManager({ store: settings });
    registerSharesIpc(shares);

    const fileServer = createFileServer({
      getShares: shares.getShares,
      getPort: () => settings.load().port,
      getAllowUpload: () => settings.load().allowUpload, // read per request: no restart needed
    });
    registerServerControl(fileServer);
    registerNetworkIpc({ getPort: () => fileServer.status().port });
    registerSettingsIpc(settings);

    createWindow();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  app.on('window-all-closed', () => {
    // Plan 07 replaces this with close-to-tray.
    if (process.platform !== 'darwin') app.quit();
  });
}
