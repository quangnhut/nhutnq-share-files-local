'use strict';

// Settings the UI may read and change (plan 09). Every patch is re-validated here.

const { ipcMain } = require('electron');
const IPC = require('../shared/ipc-channels');
const { DEFAULT_PORT } = require('../shared/constants');
const { validateSettingsPatch } = require('../shared/validate');

/** @param {ReturnType<typeof import('./settings').createSettingsStore>} store */
function registerSettingsIpc(store) {
  const publicView = (s) => ({ port: s.port, defaultPort: DEFAULT_PORT, allowUpload: s.allowUpload });

  ipcMain.handle(IPC.SETTINGS_GET, () => publicView(store.load()));

  ipcMain.handle(IPC.SETTINGS_SET, (_e, patch) => {
    const r = validateSettingsPatch(patch);
    if (!r.ok) return r;
    const next = { ...store.load(), ...r.value };
    store.save(next);
    return { ok: true, settings: publicView(next) };
  });
}

module.exports = { registerSettingsIpc };
