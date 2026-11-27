'use strict';

// Small toast at the bottom of the window, shared by all panels: window.toast(text, { error }).
(() => {
  const node = document.getElementById('toast');
  let timer;
  window.toast = (text, { error = false } = {}) => {
    clearTimeout(timer);
    node.textContent = text;
    node.classList.toggle('toast-error', error);
    node.hidden = false;
    timer = setTimeout(() => (node.hidden = true), 4000);
  };
})();
