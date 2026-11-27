'use strict';

// Sandboxed preload: only `electron` and a few Node built-ins are available,
// so channel names are inlined here (keep them in sync with src/shared/ipc-channels.js).
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  /** Real disk path of a dropped File (File.path is gone in sandboxed renderers). */
  getPathForFile: (file) => webUtils.getPathForFile(file),
  firewallTip: {
    shouldShow: () => ipcRenderer.invoke('firewallTip:get'),
    dismiss: () => ipcRenderer.invoke('firewallTip:dismiss'),
  },
  shares: {
    list: () => ipcRenderer.invoke('shares:list'),
    /** @param {string | null} folder  a path, or null to open the folder picker */
    add: (folder = null) => ipcRenderer.invoke('shares:add', folder === null ? null : [folder]),
    /** @param {string[]} paths  e.g. from a drag & drop */
    addMany: (paths) => ipcRenderer.invoke('shares:add', paths),
    rename: (id, name) => ipcRenderer.invoke('shares:rename', id, name),
    remove: (id) => ipcRenderer.invoke('shares:remove', id),
    /** @returns {() => void} unsubscribe */
    onChanged: (cb) => {
      const listener = (_e, list) => cb(list);
      ipcRenderer.on('shares:changed', listener);
      return () => ipcRenderer.removeListener('shares:changed', listener);
    },
  },
  server: {
    start: () => ipcRenderer.invoke('server:start'),
    stop: () => ipcRenderer.invoke('server:stop'),
    status: () => ipcRenderer.invoke('server:status'),
    /** @returns {() => void} unsubscribe */
    onStatus: (cb) => {
      const listener = (_e, status) => cb(status);
      ipcRenderer.on('server:statusChanged', listener);
      return () => ipcRenderer.removeListener('server:statusChanged', listener);
    },
  },
  network: {
    urls: () => ipcRenderer.invoke('network:urls'),
    /** @returns {() => void} unsubscribe */
    onUrls: (cb) => {
      const listener = (_e, urls) => cb(urls);
      ipcRenderer.on('network:urlsChanged', listener);
      return () => ipcRenderer.removeListener('network:urlsChanged', listener);
    },
  },
  /** Opens a URL the app is currently showing in the default browser. */
  openExternal: (url) => ipcRenderer.invoke('app:openExternal', url),
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    /** @param {object} patch  e.g. { port: 8080 }; main validates it */
    set: (patch) => ipcRenderer.invoke('settings:set', patch),
    /** @returns {() => void} unsubscribe */
    onChanged: (cb) => {
      const listener = (_e, view) => cb(view);
      ipcRenderer.on('settings:changed', listener);
      return () => ipcRenderer.removeListener('settings:changed', listener);
    },
  },
  stats: {
    get: () => ipcRenderer.invoke('stats:update'),
    /** Every second while the server runs, once with zeros on stop. @returns {() => void} unsubscribe */
    onUpdate: (cb) => {
      const listener = (_e, snap) => cb(snap);
      ipcRenderer.on('stats:update', listener);
      return () => ipcRenderer.removeListener('stats:update', listener);
    },
  },
});
