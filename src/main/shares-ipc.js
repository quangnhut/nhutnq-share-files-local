'use strict';

// IPC for shared folders (plan 02). Every argument from the renderer is validated here.

const { ipcMain, dialog, BrowserWindow } = require('electron');
const IPC = require('../shared/ipc-channels');
const { ShareError } = require('./shares');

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
 */
function registerSharesIpc(shares) {
  async function broadcast() {
    const list = await shares.listShares();
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.SHARES_CHANGED, list);
  }

  ipcMain.handle(IPC.SHARES_LIST, () => shares.listShares());

  // `folder` is a path, or null to pick folders with the system dialog.
  ipcMain.handle(IPC.SHARES_ADD, async (event, folder) => {
    let folders;
    if (folder === null) {
      const win = BrowserWindow.fromWebContents(event.sender);
      const picked = await dialog.showOpenDialog(win, {
        title: 'Choose folders to share',
        properties: ['openDirectory', 'multiSelections'],
      });
      if (picked.canceled) return { added: [], skipped: [] };
      folders = picked.filePaths;
    } else if (typeof folder === 'string') {
      folders = [folder];
    } else {
      return { added: [], skipped: [{ path: String(folder), reason: 'No folder given.' }] };
    }

    const added = [];
    const skipped = [];
    for (const f of folders) {
      const r = await asResult(() => shares.addShare(f));
      if (r.ok) added.push(r.value);
      else skipped.push({ path: f, reason: r.error });
    }
    if (added.length) await broadcast();
    return { added, skipped };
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
