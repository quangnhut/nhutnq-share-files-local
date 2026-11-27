'use strict';

// Live stats bar (plan 06): "● 3 devices · ↓ 12.4 MB/s ↑ 0 B/s · ⏱ 01:23:45".
(() => {
  const bar = document.getElementById('stats-bar');
  const devices = document.getElementById('stat-devices');
  const speed = document.getElementById('stat-speed');
  const uptime = document.getElementById('stat-uptime');
  const { formatBytes, formatDuration } = window.format;

  function render(s) {
    devices.textContent = `● ${s.devices} device${s.devices === 1 ? '' : 's'}`;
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

  window.api.stats.onUpdate(render);
  window.api.settings.onChanged(applyVisibility);
  window.api.stats.get().then(render);
  window.api.settings.get().then(applyVisibility);
})();
