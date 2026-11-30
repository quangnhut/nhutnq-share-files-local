'use strict';

// Server panel (plan 03): one button whose look always follows the real server state.
(() => {
  const button = document.getElementById('server-toggle');
  const statusEl = document.getElementById('server-status');
  const note = document.getElementById('server-note');
  const hint = document.getElementById('server-hint');
  const { t } = window.lang;
  let current = { state: 'stopped' };
  let shareCount = 0;

  const VIEW = {
    stopped: { label: 'server.start', cls: 'btn-primary', busy: false },
    error: { label: 'server.start', cls: 'btn-primary', busy: false },
    starting: { label: 'server.starting', cls: 'btn-primary', busy: true },
    running: { label: 'server.stop', cls: 'btn-danger', busy: false },
    stopping: { label: 'server.stopping', cls: 'btn-danger', busy: true },
  };

  function render() {
    const s = current;
    const v = VIEW[s.state];
    button.textContent = t(v.label);
    button.classList.toggle('btn-primary', v.cls === 'btn-primary');
    button.classList.toggle('btn-danger', v.cls === 'btn-danger');
    button.classList.toggle('is-busy', v.busy);
    button.disabled = v.busy;

    statusEl.classList.toggle('msg-error', s.state === 'error');
    statusEl.textContent =
      s.state === 'running'
        ? t('server.running', { port: s.port })
        : s.state === 'error'
          ? window.i18n.serverError(window.lang.current(), s)
          : s.state === 'stopped'
            ? t('server.stopped')
            : '';

    const fellBack = s.state === 'running' && s.port !== s.requestedPort;
    note.hidden = !fellBack;
    if (fellBack) note.textContent = t('server.fellBack', { requested: s.requestedPort, port: s.port });

    hint.hidden = shareCount > 0;
  }

  button.addEventListener('click', () => {
    if (current.state === 'running') window.api.server.stop();
    else if (current.state === 'stopped' || current.state === 'error') window.api.server.start();
  });

  window.lang.onChange(render);
  window.api.server.onStatus((s) => {
    current = s;
    render();
  });
  window.api.shares.onChanged((list) => {
    shareCount = list.length;
    render();
  });

  Promise.all([window.api.server.status(), window.api.shares.list()]).then(([s, list]) => {
    current = s;
    shareCount = list.length;
    render();
  });
})();
