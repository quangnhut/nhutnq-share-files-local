'use strict';

// What the tray should show for a given server state (plan 07). Pure, so it's testable
// without Electron; tray.js turns it into a real Tray + Menu.

const { APP_NAME } = require('../shared/constants');
const { t, tn, serverError } = require('../shared/i18n');

const TOOLTIP_MAX = 127; // Windows truncates tray tooltips at 127 characters

const TOGGLE = {
  stopped: { key: 'tray.start', enabled: true },
  error: { key: 'tray.start', enabled: true },
  starting: { key: 'server.starting', enabled: false },
  running: { key: 'tray.stop', enabled: true },
  stopping: { key: 'server.stopping', enabled: false },
};

/**
 * @param {{
 *   status: { state: 'stopped'|'starting'|'running'|'stopping'|'error', port?: number|null, error?: string|null,
 *             errorCode?: string|null, errorPorts?: {from: number, to: number}|null },
 *   devices?: number,
 *   primaryUrl?: string | null,   // e.g. "http://192.168.1.20:3000", null without a network
 *   lang?: 'vi' | 'en',           // plan 14; defaults to Vietnamese
 * }} input
 * @returns {{ icon: 'idle'|'running', tooltip: string, menu: object[] }}
 */
function trayModel({ status, devices = 0, primaryUrl = null, lang }) {
  const running = status.state === 'running';

  let detail;
  if (running) {
    const where = primaryUrl ? primaryUrl.replace(/^http:\/\//, '') : `localhost:${status.port}`;
    detail = tn(lang, 'tray.running', devices, { where });
  } else if (status.state === 'error' && (status.error || status.errorCode)) {
    detail = serverError(lang, status);
  } else {
    const key = { stopped: 'stopped', starting: 'starting', stopping: 'stopping', error: 'stopped' }[status.state];
    detail = t(lang, `server.${key}`);
  }
  let tooltip = `${APP_NAME} — ${detail}`;
  if (tooltip.length > TOOLTIP_MAX) tooltip = `${tooltip.slice(0, TOOLTIP_MAX - 1)}…`;

  const menu = [
    { label: t(lang, 'tray.open', { app: APP_NAME }), action: 'open' },
    { type: 'separator' },
    { label: t(lang, TOGGLE[status.state].key), enabled: TOGGLE[status.state].enabled, action: 'toggle' },
    ...(running && primaryUrl ? [{ label: t(lang, 'tray.copyUrl'), action: 'copyUrl' }] : []),
    { type: 'separator' },
    { label: t(lang, 'tray.quit'), action: 'quit' },
  ];

  return { icon: running ? 'running' : 'idle', tooltip, menu };
}

module.exports = { trayModel };
