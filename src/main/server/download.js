'use strict';

// Bare streamed download. Plan 10 adds Content-Type mapping, Range, ETag/304 and ?inline=1.

const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream');

/** RFC 6266 Content-Disposition with an ASCII fallback and a UTF-8 filename*. */
function contentDisposition(name) {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const utf8 = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {string} file  absolute, already safe-resolved
 * @param {import('fs').Stats} stat
 */
function sendFile(req, res, file, stat) {
  res.writeHead(200, {
    'Content-Type': 'application/octet-stream',
    'Content-Length': stat.size,
    'Content-Disposition': contentDisposition(path.basename(file)),
  });
  if (req.method === 'HEAD') return res.end();
  // Errors here are client aborts or the server stopping; the socket is already gone.
  pipeline(fs.createReadStream(file), res, () => {});
}

module.exports = { sendFile, contentDisposition };
