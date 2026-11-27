'use strict';

// Server panel (plan 03): one button whose look always follows the real server state.
(() => {
  const button = document.getElementById('server-toggle');
  const statusEl = document.getElementById('server-status');
  const note = document.getElementById('server-note');
  const hint = document.getElementById('server-hint');
  let current = { state: 'stopped' };
  let shareCount = 0;

  const VIEW = {
    stopped: { label: '▶ Start Server', cls: 'btn-primary', busy: false },
    error: { label: '▶ Start Server', cls: 'btn-primary', busy: false },
    starting: { label: 'Starting…', cls: 'btn-primary', busy: true },
    running: { label: '■ Stop Server', cls: 'btn-danger', busy: false },
    stopping: { label: 'Stopping…', cls: 'btn-danger', busy: true },
  };

  function render() {
    const s = current;
    const v = VIEW[s.state];
    button.textContent = v.label;
    button.classList.toggle('btn-primary', v.cls === 'btn-primary');
    button.classList.toggle('btn-danger', v.cls === 'btn-danger');
    button.classList.toggle('is-busy', v.busy);
    button.disabled = v.busy;

    statusEl.classList.toggle('msg-error', s.state === 'error');
    statusEl.textContent =
      s.state === 'running'
        ? `Running on port ${s.port}`
        : s.state === 'error'
          ? s.error
          : s.state === 'stopped'
            ? 'Stopped'
            : '';

    const fellBack = s.state === 'running' && s.port !== s.requestedPort;
    note.hidden = !fellBack;
    if (fellBack) note.textContent = `Port ${s.requestedPort} was busy — using ${s.port}.`;

    hint.hidden = shareCount > 0;
  }

  button.addEventListener('click', () => {
    if (current.state === 'running') window.api.server.stop();
    else if (current.state === 'stopped' || current.state === 'error') window.api.server.start();
  });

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
