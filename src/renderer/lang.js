'use strict';

// Current UI language (plan 14): translates the static page, runs the flag switch, and tells the
// other panels to re-render. window.lang.t(key, vars) / tn(key, n, vars) / onChange(fn).
(() => {
  const APP_NAME = 'nhutnqShareFiles';
  const i18n = window.i18n;
  let current = i18n.DEFAULT_LANGUAGE;
  const listeners = [];

  const t = (key, vars = {}) => i18n.t(current, key, { app: APP_NAME, ...vars });
  const tn = (key, n, vars = {}) => i18n.tn(current, key, n, { app: APP_NAME, ...vars });

  /** Fill every [data-i18n] text and [data-i18n-title / -aria-label] attribute. Text only, never HTML. */
  function applyStatic() {
    document.documentElement.lang = current;
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
    for (const node of document.querySelectorAll('[data-i18n-title]')) node.title = t(node.dataset.i18nTitle);
    for (const node of document.querySelectorAll('[data-i18n-aria-label]')) {
      node.setAttribute('aria-label', t(node.dataset.i18nAriaLabel));
    }
    for (const b of document.querySelectorAll('.lang-btn')) {
      b.setAttribute('aria-pressed', String(b.dataset.lang === current));
    }
  }

  function set(lang) {
    current = i18n.normalizeLanguage(lang);
    applyStatic();
    for (const fn of listeners) fn(current);
    document.body.classList.remove('is-loading');
  }

  for (const b of document.querySelectorAll('.lang-btn')) {
    b.addEventListener('click', () => {
      if (b.dataset.lang !== current) window.api.settings.set({ language: b.dataset.lang });
    });
  }

  window.lang = {
    t,
    tn,
    current: () => current,
    /** Called with the new language now and on every change, so panels re-render their text. */
    onChange(fn) {
      listeners.push(fn);
    },
  };

  window.api.settings.onChanged((s) => {
    if (s.language !== current) set(s.language);
  });
  window.api.settings.get().then((s) => set(s.language));
})();
