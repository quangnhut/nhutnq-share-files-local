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
});
