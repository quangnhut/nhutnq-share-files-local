'use strict';

// Settings the UI may read and change (plans 09, 11, 06). Every patch is re-validated here.

const { ipcMain, BrowserWindow } = require('electron');
const IPC = require('../shared/ipc-channels');
const { DEFAULT_PORT } = require('../shared/constants');
const { validateSettingsPatch } = require('../shared/validate');

/**
 * @param {ReturnType<typeof import('./settings').createSettingsStore>} store
 * @param {{ onChange?: (settings: object) => void }} [opts]  e.g. the tray re-labels on a language change
 */
function registerSettingsIpc(store, { onChange = () => {} } = {}) {
  const publicView = (s) => ({
    port: s.port,
    defaultPort: DEFAULT_PORT,
    allowUpload: s.allowUpload,
    stats: s.stats,
    language: s.language,
    introSeen: s.introSeen,
  });

  ipcMain.handle(IPC.SETTINGS_GET, () => publicView(store.load()));

  ipcMain.handle(IPC.SETTINGS_SET, (_e, patch) => {
    const r = validateSettingsPatch(patch);
    if (!r.ok) return r;
    const current = store.load();
    const next = { ...current, ...r.value, stats: { ...current.stats, ...r.value.stats } };
    store.save(next);
    const view = publicView(next);
    // Let every part of the UI react without a restart (e.g. the stats bar).
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.SETTINGS_CHANGED, view);
    onChange(next);
    return { ok: true, settings: view };
  });
}

module.exports = { registerSettingsIpc };
