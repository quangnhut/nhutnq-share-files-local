'use strict';

// Every IPC channel name lives here. Format: `domain:action`.
// Channels are added by the plans that need them.
module.exports = Object.freeze({
  APP_INFO: 'app:info',
  FIREWALL_TIP_GET: 'firewallTip:get',
  FIREWALL_TIP_DISMISS: 'firewallTip:dismiss',
  SHARES_LIST: 'shares:list',
  SHARES_ADD: 'shares:add',
  SHARES_RENAME: 'shares:rename',
  SHARES_REMOVE: 'shares:remove',
  SHARES_CHANGED: 'shares:changed', // main → renderer push
  SERVER_START: 'server:start',
  SERVER_STOP: 'server:stop',
  SERVER_STATUS: 'server:status',
  SERVER_STATUS_CHANGED: 'server:statusChanged', // main → renderer push
  NETWORK_URLS: 'network:urls',
  NETWORK_URLS_CHANGED: 'network:urlsChanged', // main → renderer push
  OPEN_EXTERNAL: 'app:openExternal',
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_CHANGED: 'settings:changed', // main → renderer push
  STATS_UPDATE: 'stats:update', // main → renderer push, every second while running
});
