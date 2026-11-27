'use strict';

// Streamed downloads with Range (video seeking, resumable downloads), ETag/304 and ?inline=1.

const fs = require('fs');
const path = require('path');
const { pipeline } = require('stream');
const { lookup } = require('./mime');

/** RFC 6266 Content-Disposition with an ASCII fallback and a UTF-8 filename*. */
function contentDisposition(name, type = 'attachment') {
  const ascii = name.replace(/[^\x20-\x7e]|["\\]/g, '_');
  const utf8 = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `${type}; filename="${ascii}"; filename*=UTF-8''${utf8}`;
}

/**
 * Parse a single-range `Range` header (RFC 9110 §14).
 * @returns {null | 'unsatisfiable' | { start: number, end: number }}
 *   null = no usable range (absent, malformed, multi-range) → send the whole file
 */
function parseRange(header, size) {
  if (typeof header !== 'string') return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;

  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (suffix === 0 || size === 0) return 'unsatisfiable';
    return { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(m[1]);
  if (m[2] !== '' && Number(m[2]) < start) return null; // last < first: invalid, ignore
  if (start >= size) return 'unsatisfiable';
  return { start, end: m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1) };
}

/**
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {string} file  absolute, already safe-resolved
 * @param {import('fs').Stats} stat
 * @param {{ inline?: boolean, onBytes?: (n: number, direction: 'out') => void }} [opts]
 */
function sendFile(req, res, file, stat, { inline = false, onBytes = () => {} } = {}) {
  const name = path.basename(file);
  const info = lookup(name);
  const etag = `"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  const headers = {
    'Content-Type': info.type,
    'Content-Disposition': contentDisposition(name, inline && info.inline ? 'inline' : 'attachment'),
    'Accept-Ranges': 'bytes',
    'Last-Modified': stat.mtime.toUTCString(),
    ETag: etag,
    'Cache-Control': 'no-cache', // always revalidate with the ETag
  };

  const inm = req.headers['if-none-match'];
  if (inm && (inm === '*' || inm.split(/\s*,\s*/).includes(etag))) {
    res.writeHead(304, headers);
    return res.end();
  }

  let range = parseRange(req.headers.range, stat.size);
  if (range && req.headers['if-range'] && req.headers['if-range'] !== etag) range = null;

  if (range === 'unsatisfiable') {
    res.writeHead(416, { ...headers, 'Content-Range': `bytes */${stat.size}`, 'Content-Length': 0 });
    return res.end();
  }
  if (range) {
    res.writeHead(206, {
      ...headers,
      'Content-Range': `bytes ${range.start}-${range.end}/${stat.size}`,
      'Content-Length': range.end - range.start + 1,
    });
  } else {
    res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  }
  if (req.method === 'HEAD') return res.end();
  // Errors here are client aborts or the server stopping; the socket is already gone.
  const stream = fs.createReadStream(file, range || undefined);
  stream.on('data', (chunk) => onBytes(chunk.length, 'out')); // live speed (plan 06)
  pipeline(stream, res, () => {});
}

module.exports = { sendFile, contentDisposition, parseRange };
