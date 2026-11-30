'use strict';

// Network URLs while the server runs (plan 04). Text only via textContent.
(() => {
  const box = document.getElementById('urls');
  const list = document.getElementById('url-list');
  const { t } = window.lang;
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
    b.textContent = t('urls.copied');
    setTimeout(() => (b.textContent = t('urls.copy')), 1500);
  }

  function row(u) {
    const li = el(
      'li',
      `url-row${u.primary ? ' is-primary' : ''}${u.kind === 'virtual' ? ' is-virtual' : ''}`
    );
    const text = el('div', 'url-text');
    text.append(el('span', 'url', u.url));
    const meta = el('span', 'url-meta', u.name);
    if (u.primary) meta.prepend(el('span', 'badge badge-ok', t('urls.recommended')));
    if (u.kind === 'virtual') meta.append(el('span', 'badge', t('urls.virtual')));
    text.append(meta);
    li.append(
      text,
      button(t('urls.copy'), (b) => copy(b, u.url)),
      button(t('urls.open'), () => window.api.openExternal(u.url))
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
        el('span', 'msg-error', t('urls.noNetwork')),
        el('span', 'url-meta', t('urls.thisPcOnly', { url: local }))
      );
      li.append(
        text,
        button(t('urls.open'), () => window.api.openExternal(local))
      );
      list.append(li);
    }
  }

  async function onStatus(s) {
    port = s.state === 'running' ? s.port : null;
    urls = port ? await window.api.network.urls() : [];
    render();
  }

  window.lang.onChange(render);
  window.api.server.onStatus(onStatus);
  window.api.network.onUrls((next) => {
    urls = next;
    render();
  });
  window.api.server.status().then(onStatus);
})();
