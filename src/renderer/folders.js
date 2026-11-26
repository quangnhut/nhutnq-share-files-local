'use strict';

// Folders panel (plan 02). User data is only ever set via textContent, never innerHTML.
(() => {
  const list = document.getElementById('folder-list');
  const empty = document.getElementById('folders-empty');
  const msg = document.getElementById('folders-msg');
  let msgTimer;

  function showMessage(text, isError = false) {
    clearTimeout(msgTimer);
    msg.textContent = text;
    msg.classList.toggle('msg-error', isError);
    msg.hidden = false;
    msgTimer = setTimeout(() => (msg.hidden = true), 4000);
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function iconButton(label, symbol, onClick) {
    const b = el('button', 'icon-btn', symbol);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  function startRename(li, share) {
    const nameEl = li.querySelector('.folder-name');
    const input = el('input', 'rename-input');
    input.value = share.name;
    input.maxLength = 100;
    input.setAttribute('aria-label', `New name for ${share.name}`);
    nameEl.replaceWith(input);
    input.focus();
    input.select();

    let done = false;
    async function finish(save) {
      if (done) return;
      done = true;
      if (save && input.value.trim() !== share.name) {
        const r = await window.api.shares.rename(share.id, input.value);
        if (!r.ok) showMessage(r.error, true);
        return; // the list re-renders from shares:changed
      }
      input.replaceWith(nameEl);
    }
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finish(true);
      if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
  }

  function render(shares) {
    list.replaceChildren();
    empty.hidden = shares.length > 0;
    for (const share of shares) {
      const li = el('li', 'folder-card');
      li.classList.toggle('is-missing', share.missing);

      const icon = el('span', 'folder-icon', '📁');
      icon.setAttribute('aria-hidden', 'true');

      const text = el('div', 'folder-text');
      const nameRow = el('div', 'folder-name-row');
      nameRow.append(el('span', 'folder-name', share.name));
      if (share.missing) nameRow.append(el('span', 'badge badge-warn', '⚠ not found'));
      const pathEl = el('div', 'folder-path', share.path);
      pathEl.title = share.path; // full path on hover when truncated
      text.append(nameRow, pathEl);

      const actions = el('div', 'folder-actions');
      actions.append(
        iconButton(`Rename ${share.name}`, '✎', () => startRename(li, share)),
        iconButton(`Stop sharing ${share.name}`, '✕', async () => {
          if (!confirm(`Stop sharing "${share.name}"?\n\nThe folder and its files are not deleted.`)) return;
          const r = await window.api.shares.remove(share.id);
          if (!r.ok) showMessage(r.error, true);
        })
      );

      li.append(icon, text, actions);
      list.append(li);
    }
  }

  document.getElementById('add-folder').addEventListener('click', async () => {
    const { added, skipped } = await window.api.shares.add(null);
    const parts = [];
    if (added.length) parts.push(`Added ${added.length} folder${added.length > 1 ? 's' : ''}`);
    for (const s of skipped) parts.push(`${s.reason} (${s.path})`);
    if (parts.length) showMessage(parts.join(' · '), added.length === 0);
  });

  window.api.shares.onChanged(render);
  window.api.shares.list().then(render);
})();
