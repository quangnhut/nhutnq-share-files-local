'use strict';

// Intro dialog (plan 14): what the app does, main features, step-by-step use, author.
// Opens by itself until the user closes it once; after that from the "?" button.
(() => {
  const AUTHOR = 'Nhutnq';
  const dialog = document.getElementById('intro-dialog');
  const author = document.getElementById('intro-author');
  const versionEl = document.getElementById('intro-version');
  const { t } = window.lang;
  let version = '';

  function renderCredit() {
    author.textContent = t('intro.author', { name: AUTHOR });
    versionEl.textContent = version ? t('intro.version', { version }) : '';
  }

  function open() {
    dialog.showModal();
    dialog.scrollTop = 0; // showModal focuses "Got it" at the bottom; start reading at the top
  }

  // Esc, "Got it" and the form's method="dialog" all end in 'close'.
  dialog.addEventListener('close', () => window.api.settings.set({ introSeen: true }));
  document.getElementById('open-intro').addEventListener('click', open);
  window.lang.onChange(renderCredit);

  Promise.all([window.api.getAppInfo(), window.api.settings.get()]).then(([info, s]) => {
    version = info.version;
    renderCredit();
    if (!s.introSeen) open();
  });
})();
