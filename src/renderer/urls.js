'use strict';

// Network URLs while the server runs (plan 04). Text only via textContent.
(() => {
  const box = document.getElementById('urls');
  const list = document.getElementById('url-list');
  let port = null;
  let urls = [];

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, onClick) {
    const b = el('button', 'btn btn-small btn-secondary', label);
    b.type = 'button';
    b.addEventListener('click', () => onClick(b));
    return b;
  }

  async function copy(b, url) {
    await navigator.clipboard.writeText(url);
    b.textContent = 'Copied ✓';
    setTimeout(() => (b.textContent = 'Copy'), 1500);
  }

  function row(u) {
    const li = el(
      'li',
      `url-row${u.primary ? ' is-primary' : ''}${u.kind === 'virtual' ? ' is-virtual' : ''}`
    );
    const text = el('div', 'url-text');
    text.append(el('span', 'url', u.url));
    const meta = el('span', 'url-meta', u.name);
    if (u.primary) meta.prepend(el('span', 'badge badge-ok', 'Recommended'));
    if (u.kind === 'virtual') meta.append(el('span', 'badge', 'virtual'));
    text.append(meta);
    li.append(
      text,
      button('Copy', (b) => copy(b, u.url)),
      button('Open', () => window.api.openExternal(u.url))
    );
    return li;
  }

  function render() {
    box.hidden = port === null;
    if (port === null) return;
    list.replaceChildren();
    if (urls.length) {
      list.append(...urls.map(row));
    } else {
      const local = `http://localhost:${port}`;
      const li = el('li', 'url-row');
      const text = el('div', 'url-text');
      text.append(
        el('span', 'msg-error', 'No network connection — connect to Wi-Fi to share.'),
        el('span', 'url-meta', `This PC only: ${local}`)
      );
      li.append(
        text,
        button('Open', () => window.api.openExternal(local))
      );
      list.append(li);
    }
  }

  async function onStatus(s) {
    port = s.state === 'running' ? s.port : null;
    urls = port ? await window.api.network.urls() : [];
    render();
  }

  window.api.server.onStatus(onStatus);
  window.api.network.onUrls((next) => {
    urls = next;
    render();
  });
  window.api.server.status().then(onStatus);
})();
