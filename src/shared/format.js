'use strict';

// Human-readable numbers, shared by main (CommonJS) and the sandboxed renderer (<script>,
// sets window.format), like validate.js.
(function (exports) {
  /** Base 1024: "512 B", "1.5 KB", "12.4 MB". */
  function formatBytes(n) {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (n >= 1024 && i < units.length - 1) {
      n /= 1024;
      i++;
    }
    return i === 0 ? `${Math.round(n)} B` : `${n.toFixed(1)} ${units[i]}`;
  }

  /** "01:23:45"; past 24 h "2d 05:07". */
  function formatDuration(ms) {
    const total = Math.floor(ms / 1000);
    const d = Math.floor(total / 86400);
    const h = Math.floor((total % 86400) / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const p = (x) => String(x).padStart(2, '0');
    return d > 0 ? `${d}d ${p(h)}:${p(m)}` : `${p(h)}:${p(m)}:${p(s)}`;
  }

  exports.formatBytes = formatBytes;
  exports.formatDuration = formatDuration;
})(typeof module === 'object' ? module.exports : (globalThis.format = {}));
