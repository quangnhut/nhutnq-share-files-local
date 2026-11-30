'use strict';

// Live stats bar (plan 06): "● 3 devices · ↓ 12.4 MB/s ↑ 0 B/s · ⏱ 01:23:45".
(() => {
  const bar = document.getElementById('stats-bar');
  const devices = document.getElementById('stat-devices');
  const speed = document.getElementById('stat-speed');
  const uptime = document.getElementById('stat-uptime');
  const { formatBytes, formatDuration } = window.format;
  let last = { devices: 0, speedIn: 0, speedOut: 0, uptimeMs: 0 };

  function render(s) {
    last = s;
    devices.textContent = window.lang.tn('stats.devices', s.devices);
    devices.classList.toggle('is-live', s.devices > 0);
    speed.textContent = `↓ ${formatBytes(s.speedOut)}/s ↑ ${formatBytes(s.speedIn)}/s`;
    uptime.textContent = `⏱ ${formatDuration(s.uptimeMs)}`;
  }

  /** Which items are visible comes from settings; all hidden → no bar. */
  function applyVisibility({ stats }) {
    devices.hidden = !stats.showDevices;
    speed.hidden = !stats.showSpeed;
    uptime.hidden = !stats.showUptime;
    bar.hidden = !(stats.showDevices || stats.showSpeed || stats.showUptime);
  }

  window.lang.onChange(() => render(last));
  window.api.stats.onUpdate(render);
  window.api.settings.onChanged(applyVisibility);
  window.api.stats.get().then(render);
  window.api.settings.get().then(applyVisibility);
})();
