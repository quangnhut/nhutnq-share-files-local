'use strict';

// IPC for shared folders (plan 02). Every argument from the renderer is validated here.

const { ipcMain, dialog, BrowserWindow } = require('electron');
const IPC = require('../shared/ipc-channels');
const { ShareError } = require('./shares');
const { t } = require('../shared/i18n');

const MAX_FOLDERS_PER_ADD = 100;

/** Turn ShareErrors into `{ error }` results the UI can show; rethrow anything unexpected. */
async function asResult(fn) {
  try {
    return { ok: true, value: await fn() };
  } catch (err) {
    if (err instanceof ShareError) return { ok: false, code: err.code, error: err.message };
    throw err;
  }
}

/**
 * @param {ReturnType<typeof import('./shares').createShareManager>} shares
 * @param {{ getLanguage?: () => string }} [opts]
 */
function registerSharesIpc(shares, { getLanguage = () => undefined } = {}) {
  async function broadcast() {
    const list = await shares.listShares();
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.SHARES_CHANGED, list);
  }

  ipcMain.handle(IPC.SHARES_LIST, () => shares.listShares());

  // `folders`: null → pick with the system dialog; an array of paths → drag & drop (plan 05).
  ipcMain.handle(IPC.SHARES_ADD, async (event, folders) => {
    if (folders === null) {
      const win = BrowserWindow.fromWebContents(event.sender);
      const picked = await dialog.showOpenDialog(win, {
        title: t(getLanguage(), 'folders.dialogTitle'),
        properties: ['openDirectory', 'multiSelections'],
      });
      if (picked.canceled) return { added: [], skipped: [] };
      folders = picked.filePaths;
    }
    if (!Array.isArray(folders)) return { added: [], skipped: [] };

    const result = await shares.addMany(folders.slice(0, MAX_FOLDERS_PER_ADD));
    if (result.added.length) await broadcast();
    return result;
  });

  ipcMain.handle(IPC.SHARES_RENAME, async (_e, id, name) => {
    const r = await asResult(() => shares.renameShare(String(id), name));
    if (r.ok) await broadcast();
    return r;
  });

  ipcMain.handle(IPC.SHARES_REMOVE, async (_e, id) => {
    const r = await asResult(() => shares.removeShare(String(id)));
    if (r.ok) await broadcast();
    return r;
  });
}

module.exports = { registerSharesIpc };
