'use strict';

// System tray (plan 07): status icon, tooltip and menu, from tray-model.js.

const path = require('path');
const { Tray, Menu, Notification, nativeImage, clipboard } = require('electron');
const { trayModel } = require('./tray-model');

const ASSETS = path.join(__dirname, '..', '..', 'assets');

/**
 * @param {{
 *   getInput: () => Parameters<typeof trayModel>[0],
 *   onOpen: () => void,
 *   onToggle: () => void,
 *   onQuit: () => void,
 * }} deps
 */
function createTray({ getInput, onOpen, onToggle, onQuit }) {
  // Windows wants .ico (several sizes for DPI scaling); Linux/macOS use the PNG.
  const ext = process.platform === 'win32' ? 'ico' : 'png';
  const icons = {
    idle: nativeImage.createFromPath(path.join(ASSETS, `tray-idle.${ext}`)),
    running: nativeImage.createFromPath(path.join(ASSETS, `tray-running.${ext}`)),
  };
  const tray = new Tray(icons.idle);
  const actions = {
    open: onOpen,
    toggle: onToggle,
    copyUrl: () => {
      const url = getInput().primaryUrl;
      if (url) clipboard.writeText(url);
    },
    quit: onQuit,
  };
  let lastIcon = 'idle';
  let lastMenu = '';

  function refresh() {
    if (tray.isDestroyed()) return;
    const m = trayModel(getInput());
    if (m.icon !== lastIcon) tray.setImage(icons[(lastIcon = m.icon)]);
    tray.setToolTip(m.tooltip);
    const key = JSON.stringify(m.menu);
    if (key !== lastMenu) {
      lastMenu = key; // only rebuild when it changed, so an open menu doesn't flicker
      tray.setContextMenu(
        Menu.buildFromTemplate(
          m.menu.map((i) =>
            i.type === 'separator'
              ? i
              : { label: i.label, enabled: i.enabled ?? true, click: () => actions[i.action]() }
          )
        )
      );
    }
  }

  // Windows: left click / double click opens the window. (Linux app indicators only show the menu.)
  tray.on('click', onOpen);
  tray.on('double-click', onOpen);
  refresh();

  return {
    refresh,
    destroy: () => tray.destroy(),
    /** One-off hint, e.g. "still running in the tray". */
    notify(title, content) {
      if (process.platform === 'win32') tray.displayBalloon({ title, content, iconType: 'info' });
      else if (Notification.isSupported()) new Notification({ title, body: content, silent: true }).show();
    },
  };
}

module.exports = { createTray };
