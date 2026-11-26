'use strict';

window.api.getAppInfo().then(async ({ version, platform }) => {
  document.getElementById('version').textContent = `v${version}`;

  // One-time Windows Firewall tip (plan 12). Only Windows shows that prompt.
  if (platform === 'win32' && (await window.api.firewallTip.shouldShow())) {
    const tip = document.getElementById('firewall-tip');
    tip.hidden = false;
    document.getElementById('firewall-tip-ok').addEventListener('click', async () => {
      await window.api.firewallTip.dismiss();
      tip.hidden = true;
    });
  }
});
