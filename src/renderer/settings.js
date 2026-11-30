'use strict';

// Settings dialog (plans 09, 11, 06).
(() => {
  const dialog = document.getElementById('settings-dialog');
  const form = document.getElementById('settings-form');
  const portInput = document.getElementById('port-input');
  const allowUpload = document.getElementById('allow-upload');
  const showDevices = document.getElementById('show-devices');
  const showSpeed = document.getElementById('show-speed');
  const showUptime = document.getElementById('show-uptime');
  const portError = document.getElementById('port-error');
  const notice = document.getElementById('port-notice');
  const saveBtn = document.getElementById('settings-save');
  const { t } = window.lang;
  let defaultPort = 3000;

  /** Instant feedback with the same validator main uses. */
  function checkPort() {
    const r = window.validate.validatePort(portInput.value);
    portError.hidden = r.ok;
    portError.textContent = r.ok ? '' : t('settings.portError');
    portInput.setAttribute('aria-invalid', String(!r.ok));
    saveBtn.disabled = !r.ok;
    return r;
  }

  document.getElementById('open-settings').addEventListener('click', async () => {
    const s = await window.api.settings.get();
    defaultPort = s.defaultPort;
    portInput.value = String(s.port);
    allowUpload.checked = s.allowUpload;
    showDevices.checked = s.stats.showDevices;
    showSpeed.checked = s.stats.showSpeed;
    showUptime.checked = s.stats.showUptime;
    notice.hidden = true;
    checkPort();
    dialog.showModal();
    portInput.focus();
  });

  portInput.addEventListener('input', () => {
    notice.hidden = true;
    checkPort();
  });

  document.getElementById('port-reset').addEventListener('click', () => {
    portInput.value = String(defaultPort);
    notice.hidden = true;
    checkPort();
  });

  document.getElementById('settings-cancel').addEventListener('click', () => dialog.close());

  form.addEventListener('submit', async (e) => {
    e.preventDefault(); // keep the dialog open until we know the outcome
    const r = checkPort();
    if (!r.ok) return;

    const res = await window.api.settings.set({
      port: r.value,
      allowUpload: allowUpload.checked,
      stats: {
        showDevices: showDevices.checked,
        showSpeed: showSpeed.checked,
        showUptime: showUptime.checked,
      },
    });
    if (!res.ok) {
      portError.hidden = false;
      portError.textContent = t('settings.portError'); // the port is the only field that can fail
      return;
    }

    const status = await window.api.server.status();
    if (status.state === 'running' && status.requestedPort !== res.settings.port) {
      notice.hidden = false; // saved; offer a restart instead of dropping connections now
      return;
    }
    dialog.close();
    window.toast(t('settings.saved'));
  });

  document.getElementById('restart-now').addEventListener('click', async () => {
    dialog.close();
    await window.api.server.stop();
    await window.api.server.start();
  });
})();
