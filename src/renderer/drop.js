'use strict';

// Drag folders from Explorer onto the window to share them (plan 05).
(() => {
  const overlay = document.getElementById('drop-overlay');
  const { t, tn } = window.lang;

  // Safety net: browsers repeat dragover at least every 350 ms while a drag hovers, so a
  // 1 s silence means the drag ended in a way that sent no dragleave. The overlay never sticks.
  const STALE_MS = 1000;
  let staleTimer;

  const hasFiles = (e) => e.dataTransfer && [...e.dataTransfer.types].includes('Files');
  const hide = () => {
    clearTimeout(staleTimer);
    overlay.hidden = true;
  };
  const show = () => {
    overlay.hidden = false;
    clearTimeout(staleTimer);
    staleTimer = setTimeout(hide, STALE_MS);
  };

  document.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    show();
  });

  // Without preventDefault here, Electron would navigate to the dropped file.
  document.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!e.dataTransfer) return;
    e.dataTransfer.dropEffect = hasFiles(e) ? 'copy' : 'none';
    if (hasFiles(e)) show();
  });

  // Moving between child elements gives a relatedTarget (the element entered). Leaving the
  // window or cancelling the drag (Esc) gives null. Counting enter/leave pairs breaks on cancel,
  // because nested elements each fire dragenter but a cancel fires only one dragleave.
  document.addEventListener('dragleave', (e) => {
    if (e.relatedTarget === null) hide();
  });

  // Drag cancelled with Esc, or dropped outside the window.
  document.addEventListener('dragend', hide);
  window.addEventListener('blur', hide);

  document.addEventListener('drop', async (e) => {
    e.preventDefault();
    hide();
    const paths = [...(e.dataTransfer?.files || [])].map((f) => window.api.getPathForFile(f)).filter(Boolean);
    if (!paths.length) return;

    const { added, skipped } = await window.api.shares.addMany(paths);
    window.toast(summary(added, skipped), { error: added.length === 0 });
  });

  /** "Added 2 folders · skipped a.txt — not a folder" */
  function summary(added, skipped) {
    const parts = [];
    if (added.length) parts.push(tn('folders.added', added.length));

    const byReason = new Map();
    for (const s of skipped) {
      const reason = t(`share.err.${s.code}`).replace(/\.$/, '').toLowerCase();
      byReason.set(reason, [...(byReason.get(reason) || []), s.path]);
    }
    for (const [reason, paths] of byReason) {
      const what = paths.length === 1 ? baseName(paths[0]) : tn('folders.items', paths.length);
      parts.push(t('folders.skipped', { what, reason }));
    }
    const text = parts.join(' · ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function baseName(p) {
    return p.split(/[\\/]/).filter(Boolean).pop() || p;
  }
})();
