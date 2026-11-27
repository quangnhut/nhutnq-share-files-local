'use strict';

// Settings dialog (plan 09). Plans 06 and 11 add their fields here.
(() => {
  const dialog = document.getElementById('settings-dialog');
  const form = document.getElementById('settings-form');
  const portInput = document.getElementById('port-input');
  const portError = document.getElementById('port-error');
  const notice = document.getElementById('port-notice');
  const saveBtn = document.getElementById('settings-save');
  let defaultPort = 3000;

  /** Instant feedback with the same validator main uses. */
  function checkPort() {
    const r = window.validate.validatePort(portInput.value);
    portError.hidden = r.ok;
    portError.textContent = r.ok ? '' : r.error;
    portInput.setAttribute('aria-invalid', String(!r.ok));
    saveBtn.disabled = !r.ok;
    return r;
  }

  document.getElementById('open-settings').addEventListener('click', async () => {
    const s = await window.api.settings.get();
    defaultPort = s.defaultPort;
    portInput.value = String(s.port);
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

    const res = await window.api.settings.set({ port: r.value });
    if (!res.ok) {
      portError.hidden = false;
      portError.textContent = res.error;
      return;
    }

    const status = await window.api.server.status();
    if (status.state === 'running' && status.requestedPort !== res.settings.port) {
      notice.hidden = false; // saved; offer a restart instead of dropping connections now
      return;
    }
    dialog.close();
    window.toast('Settings saved');
  });

  document.getElementById('restart-now').addEventListener('click', async () => {
    dialog.close();
    await window.api.server.stop();
    await window.api.server.start();
  });
})();
