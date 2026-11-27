'use strict';

// Progressive enhancement only: the pages work fully without this script.
// Instant filter for the current folder page. Ignores case and accents ("anh" finds "Ảnh").
(() => {
  const input = document.getElementById('filter');
  const list = document.getElementById('list');
  if (!input || !list) return;

  const fold = (s) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  const rows = [...list.querySelectorAll('.row')].map((row) => ({
    row,
    key: fold(row.querySelector('.name').textContent),
  }));
  const noMatch = document.getElementById('no-match');

  input.hidden = false;
  input.addEventListener('input', () => {
    const q = fold(input.value.trim());
    let shown = 0;
    for (const { row, key } of rows) {
      const hit = key.includes(q);
      row.hidden = !hit;
      if (hit) shown++;
    }
    noMatch.hidden = shown > 0;
  });

  // "/" focuses the filter, like many file browsers.
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== input) {
      e.preventDefault();
      input.focus();
    }
  });
})();

// Upload widget (plan 11): upgrades the plain form to one request per file with a progress bar,
// speed, time left and cancel. Files over the limit are refused before anything is sent.
(() => {
  const form = document.querySelector('form.upload');
  if (!form) return;
  const max = Number(form.dataset.maxUpload);
  const limit = form.querySelector('.upload-hint').textContent.replace(/^Max | per file$/g, '');
  const input = form.querySelector('input[type="file"]');
  const list = document.getElementById('uploads');
  let active = 0;
  let saved = 0;

  // Stops at MB so sizes compare directly with the "5000 MB" limit (5001 MiB would show "4.9 GB").
  const fmt = (b) => {
    const u = ['B', 'KB', 'MB'];
    let i = 0;
    while (b >= 1024 && i < u.length - 1) {
      b /= 1024;
      i++;
    }
    return `${i ? b.toFixed(1) : b} ${u[i]}`;
  };
  const fmtTime = (s) =>
    s < 60
      ? `${Math.ceil(s)} s`
      : s < 3600
        ? `${Math.floor(s / 60)} min ${Math.floor(s % 60)} s`
        : `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function row(file) {
    const li = el('li', 'upload-row');
    const top = el('div', 'upload-top');
    top.append(el('span', 'upload-name', file.name), el('span', 'upload-size', fmt(file.size)));
    const bar = el('progress', 'upload-bar');
    bar.max = 100;
    bar.value = 0;
    const status = el('span', 'upload-status', 'Waiting…');
    const cancel = el('button', 'upload-cancel', '✕');
    cancel.type = 'button';
    cancel.title = 'Cancel';
    cancel.setAttribute('aria-label', `Cancel ${file.name}`);
    const bottom = el('div', 'upload-bottom');
    bottom.append(status, cancel);
    li.append(top, bar, bottom);
    list.append(li);
    return { li, bar, status, cancel };
  }

  function done(r, text, cls) {
    r.status.textContent = text;
    r.li.classList.add(cls);
    r.cancel.remove();
  }

  function send(file) {
    const r = row(file);
    if (file.size > max) return done(r, `Too large (max ${limit})`, 'is-error');

    active++;
    const xhr = new XMLHttpRequest();
    xhr.open('POST', location.pathname + location.search);
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('X-File-Size', String(file.size));
    const t0 = performance.now();
    xhr.upload.onprogress = (e) => {
      if (!e.lengthComputable) return;
      const secs = (performance.now() - t0) / 1000;
      const speed = e.loaded / Math.max(secs, 0.001);
      r.bar.value = (e.loaded / e.total) * 100;
      const left = speed > 0 ? ` · ${fmtTime((e.total - e.loaded) / speed)} left` : '';
      r.status.textContent = `${Math.floor(r.bar.value)}% · ${fmt(speed)}/s${left}`;
    };
    xhr.onload = () => {
      let body = {};
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // not JSON
      }
      if (xhr.status === 201) {
        saved++;
        r.bar.value = 100;
        done(r, `Saved as ${body.files?.[0]?.name ?? file.name}`, 'is-done');
      } else {
        done(r, body.error || `Upload failed (${xhr.status})`, 'is-error');
      }
    };
    xhr.onerror = () => done(r, 'Connection lost', 'is-error');
    xhr.onabort = () => done(r, 'Cancelled', 'is-error');
    xhr.onloadend = () => {
      active--;
      if (active === 0 && saved > 0) setTimeout(() => location.reload(), 1000);
    };
    r.cancel.addEventListener('click', () => xhr.abort());

    const data = new FormData();
    data.append('file', file, file.name);
    xhr.send(data);
  }

  const start = (files) => [...files].forEach(send);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    start(input.files);
    form.reset();
  });

  // Drop files anywhere on the page.
  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  document.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    document.body.classList.add('is-dragging');
  });
  document.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null) document.body.classList.remove('is-dragging');
  });
  document.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    document.body.classList.remove('is-dragging');
    start(e.dataTransfer.files);
  });

  // Leaving mid-upload would cancel it.
  window.addEventListener('beforeunload', (e) => {
    if (active > 0) e.preventDefault();
  });
})();
