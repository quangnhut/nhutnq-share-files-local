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
