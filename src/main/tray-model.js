'use strict';

// What the tray should show for a given server state (plan 07). Pure, so it's testable
// without Electron; tray.js turns it into a real Tray + Menu.

const { APP_NAME } = require('../shared/constants');

const TOOLTIP_MAX = 127; // Windows truncates tray tooltips at 127 characters

const TOGGLE = {
  stopped: { label: 'Start Server', enabled: true },
  error: { label: 'Start Server', enabled: true },
  starting: { label: 'Starting…', enabled: false },
  running: { label: 'Stop Server', enabled: true },
  stopping: { label: 'Stopping…', enabled: false },
};

/**
 * @param {{
 *   status: { state: 'stopped'|'starting'|'running'|'stopping'|'error', port?: number|null, error?: string|null },
 *   devices?: number,
 *   primaryUrl?: string | null,   // e.g. "http://192.168.1.20:3000", null without a network
 * }} input
 * @returns {{ icon: 'idle'|'running', tooltip: string, menu: object[] }}
 */
function trayModel({ status, devices = 0, primaryUrl = null }) {
  const running = status.state === 'running';

  let detail;
  if (running) {
    const where = primaryUrl ? primaryUrl.replace(/^http:\/\//, '') : `localhost:${status.port}`;
    detail = `Running on ${where} · ${devices} device${devices === 1 ? '' : 's'}`;
  } else if (status.state === 'error' && status.error) {
    detail = status.error;
  } else {
    detail = { stopped: 'Stopped', starting: 'Starting…', stopping: 'Stopping…', error: 'Stopped' }[
      status.state
    ];
  }
  let tooltip = `${APP_NAME} — ${detail}`;
  if (tooltip.length > TOOLTIP_MAX) tooltip = `${tooltip.slice(0, TOOLTIP_MAX - 1)}…`;

  const menu = [
    { label: `Open ${APP_NAME}`, action: 'open' },
    { type: 'separator' },
    { ...TOGGLE[status.state], action: 'toggle' },
    ...(running && primaryUrl ? [{ label: 'Copy URL', action: 'copyUrl' }] : []),
    { type: 'separator' },
    { label: 'Quit', action: 'quit' },
  ];

  return { icon: running ? 'running' : 'idle', tooltip, menu };
}

module.exports = { trayModel };
