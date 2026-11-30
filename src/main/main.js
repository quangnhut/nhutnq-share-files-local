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
const { getLanUrls } = require('./network');
const { createTray } = require('./tray');
const { t } = require('../shared/i18n');

app.setName(APP_NAME);
if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

/** @type {BrowserWindow | null} */
let win = null;
/** Set once the user really wants to quit (tray Quit, Windows shutdown); until then ✕ only hides. */
let quitting = false;
/** Called when the window is first hidden to the tray (one-time hint). */
let onHiddenToTray = () => {};

function createWindow() {
  win = new BrowserWindow({
    width: 900,
    height: 640,
    minWidth: 720,
    minHeight: 520,
    title: APP_NAME,
    icon: path.join(__dirname, '..', '..', 'assets', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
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
  // Closing the window keeps the app (and the server) running in the tray (plan 07).
  win.on('close', (e) => {
    if (quitting) return;
    e.preventDefault();
    win.hide();
    onHiddenToTray();
  });
  // Windows log-off / shutdown: let the window close so we never block the session ending.
  win.on('query-session-end', () => (quitting = true));
  win.on('session-end', () => (quitting = true));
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

    const getLanguage = () => settings.load().language; // plan 14: read live, no restart needed
    const shares = createShareManager({ store: settings });
    registerSharesIpc(shares, { getLanguage });

    const fileServer = createFileServer({
      getShares: shares.getShares,
      getPort: () => settings.load().port,
      getAllowUpload: () => settings.load().allowUpload, // read per request: no restart needed
      getLanguage,
    });
    let tray = null;
    const control = registerServerControl(fileServer, { onStatus: () => tray?.refresh() });
    registerNetworkIpc({ getPort: () => fileServer.status().port });
    registerSettingsIpc(settings, { onChange: () => tray?.refresh() });

    tray = createTray({
      getInput: () => {
        const status = control.getStatus();
        const urls = status.port ? getLanUrls(status.port) : [];
        return {
          status,
          devices: fileServer.stats().devices,
          primaryUrl: urls.find((u) => u.primary)?.url ?? null,
          lang: getLanguage(),
        };
      },
      onOpen: focusWindow,
      onToggle: () => (control.getStatus().state === 'running' ? control.stop() : control.start()),
      onQuit: () => app.quit(),
    });
    setInterval(() => tray.refresh(), 5000).unref(); // device count in the tooltip

    onHiddenToTray = () => {
      if (settings.load().trayHintShown) return;
      settings.save({ ...settings.load(), trayHintShown: true });
      tray.notify(APP_NAME, t(getLanguage(), 'tray.hint', { app: APP_NAME }));
    };

    // One quit path for everything (tray Quit, Cmd+Q, app.quit()): stop the server first, at most 5 s.
    let cleanedUp = false;
    app.on('before-quit', (e) => {
      quitting = true;
      if (cleanedUp) return;
      e.preventDefault();
      Promise.race([control.stop(), new Promise((r) => setTimeout(r, 5000))]).finally(() => {
        cleanedUp = true;
        tray.destroy();
        app.quit();
      });
    });

    createWindow();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });

  // Stay alive in the tray even if the window is gone; only Quit exits.
  app.on('window-all-closed', () => {});
}
