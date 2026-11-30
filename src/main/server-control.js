'use strict';

// Start/stop state machine for the file server + its IPC (plan 03), and the 1 s stats push (plan 06).
//   stopped → starting → running → stopping → stopped,  starting → error
// Clicks while starting/stopping are ignored.

const { ipcMain, BrowserWindow } = require('electron');
const IPC = require('../shared/ipc-channels');

/**
 * @param {ReturnType<typeof import('./server/server').createFileServer>} fileServer
 * @param {{ onStatus?: (status: object) => void }} [opts]  e.g. the tray (plan 07)
 */
function registerServerControl(fileServer, { onStatus = () => {} } = {}) {
  /** @type {{ state: 'stopped'|'starting'|'running'|'stopping'|'error', port: number|null, requestedPort: number|null, startedAt: number|null, error: string|null, errorCode: string|null, errorPorts: {from: number, to: number}|null }} */
  let status = {
    state: 'stopped',
    port: null,
    requestedPort: null,
    startedAt: null,
    error: null,
    errorCode: null, // with errorPorts, lets the window and tray translate the error (plan 14)
    errorPorts: null,
  };
  let statsTimer = null;

  function pushStats() {
    const snap = fileServer.stats();
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.STATS_UPDATE, snap);
  }

  function set(next) {
    status = { ...status, ...next };
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.SERVER_STATUS_CHANGED, status);
    onStatus(status);
    return status;
  }

  async function start() {
    if (status.state !== 'stopped' && status.state !== 'error') return status;
    set({ state: 'starting', error: null, errorCode: null, errorPorts: null });
    try {
      const { port, requestedPort } = await fileServer.start();
      statsTimer = setInterval(pushStats, 1000);
      pushStats();
      return set({ state: 'running', port, requestedPort, startedAt: fileServer.status().startedAt });
    } catch (err) {
      return set({
        state: 'error',
        port: null,
        startedAt: null,
        error: err.message,
        errorCode: err.code ?? null,
        errorPorts: err.ports ?? null,
      });
    }
  }

  async function stop() {
    if (status.state !== 'running') return status;
    set({ state: 'stopping' });
    clearInterval(statsTimer);
    statsTimer = null;
    await fileServer.stop();
    pushStats(); // zeros
    return set({ state: 'stopped', port: null, startedAt: null });
  }

  ipcMain.handle(IPC.SERVER_START, start);
  ipcMain.handle(IPC.SERVER_STOP, stop);
  ipcMain.handle(IPC.SERVER_STATUS, () => status);
  ipcMain.handle(IPC.STATS_UPDATE, () => fileServer.stats());

  return { start, stop, getStatus: () => status };
}

module.exports = { registerServerControl };
