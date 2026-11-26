'use strict';

// Safety net for "no outbound traffic": the app's own windows may only load local files
// and LAN/loopback addresses. See .claude/rules/lan-only-privacy.md.

const { isPrivateIp } = require('./server/lan-guard');

const LOCAL_SCHEMES = new Set(['file:', 'devtools:', 'data:', 'blob:']);
const HTTP_SCHEMES = new Set(['http:', 'https:', 'ws:', 'wss:']);

/** @param {string} url */
function isAllowedAppUrl(url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (LOCAL_SCHEMES.has(u.protocol)) return true;
  if (!HTTP_SCHEMES.has(u.protocol)) return false;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  return host === 'localhost' || isPrivateIp(host);
}

/**
 * Cancel any request from the app's own windows that isn't local.
 * @param {import('electron').Session} session
 */
function installOutboundGuard(session) {
  session.webRequest.onBeforeRequest((details, callback) => {
    const allowed = isAllowedAppUrl(details.url);
    if (!allowed) console.warn(`[outbound-guard] blocked ${details.url}`);
    callback({ cancel: !allowed });
  });
}

module.exports = { isAllowedAppUrl, installOutboundGuard };
