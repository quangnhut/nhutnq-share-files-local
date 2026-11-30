'use strict';

// Streamed multipart uploads (plan 11). Files go to a hidden `.name.rand.part` first, then are
// renamed onto a name reserved with an exclusive create, so nothing is ever overwritten.

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const busboy = require('busboy');
const { t } = require('../../shared/i18n');

const MAX_FILES = 20;
const MAX_NAME_LENGTH = 200;
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(\.|$)/i;

/** Exact limit for people: "5000 MB", "1 KB" (formatSize would round 5000 MiB to "4.9 GB"). */
function formatLimit(bytes) {
  if (bytes % (1024 * 1024) === 0) return `${bytes / (1024 * 1024)} MB`;
  if (bytes % 1024 === 0) return `${bytes / 1024} KB`;
  return `${bytes} B`;
}

/**
 * Safe file name for any OS (Windows rules are the strictest).
 * @param {unknown} name  as sent by the browser
 */
function sanitizeFileName(name) {
  let n = String(name ?? '')
    .split(/[/\\]/)
    .pop()
    .normalize('NFC')
    // eslint-disable-next-line no-control-regex -- stripping control characters is the point
    .replace(/[\x00-\x1f\x7f<>:"|?*]/g, '')
    .trim()
    .replace(/[. ]+$/, '') // Windows drops trailing dots/spaces
    .replace(/^\.+/, ''); // no hidden uploads; dot-prefix is reserved for .part files
  if (WINDOWS_DEVICE.test(n)) n = `_${n}`;
  if (n.length > MAX_NAME_LENGTH) {
    const ext = path.extname(n).slice(0, 20);
    n = n.slice(0, MAX_NAME_LENGTH - ext.length) + ext;
  }
  return n || 'upload';
}

/**
 * Create an empty placeholder at the first free name (`a.txt`, `a (1).txt`, …) and return its path.
 * The exclusive create (`wx`) makes this race-free between concurrent uploads.
 */
async function reserveName(dir, name) {
  const ext = path.extname(name);
  const base = name.slice(0, name.length - ext.length);
  for (let i = 0; i < 10000; i++) {
    const candidate = path.join(dir, i === 0 ? name : `${base} (${i})${ext}`);
    try {
      await (await fs.promises.open(candidate, 'wx')).close();
      return candidate;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
    }
  }
  throw new Error('No free file name');
}

/** Close a write stream, then delete its file (Windows can't delete an open file). */
function discard(out, file) {
  const rm = () => fs.rm(file, { force: true }, () => {});
  if (out.closed) rm();
  else {
    out.once('close', rm);
    out.destroy();
  }
}

/**
 * Handle POST multipart/form-data into `dir`.
 * @param {import('http').IncomingMessage} req
 * @param {import('http').ServerResponse} res
 * @param {{
 *   dir: string,                         // safe-resolved target folder
 *   maxBytes: number,                    // per file
 *   getFreeBytes: (dir: string) => Promise<number>,
 *   reply: (status: number, payload: { files?: {name: string, size: number}[], error?: string }) => void,
 *   lang?: string,                       // language of the error messages (plan 14)
 * }} opts
 */
async function handleUpload(req, res, { dir, maxBytes, getFreeBytes, reply, onBytes = () => {}, lang }) {
  const tooBig = t(lang, 'up.tooBig', { limit: formatLimit(maxBytes) });
  const saveFailed = t(lang, 'up.saveFailed');
  const declared = Number(req.headers['x-file-size']);
  const length = Number(req.headers['content-length']);
  // Reject before reading the body when we already know it can't fit.
  if (declared > maxBytes || length > maxBytes * MAX_FILES + 1024 * 1024)
    return reply(413, { error: tooBig });
  if (length && length > (await getFreeBytes(dir))) {
    return reply(507, { error: t(lang, 'up.noSpace') });
  }

  let bb;
  try {
    bb = busboy({
      headers: req.headers,
      defParamCharset: 'utf8', // busboy decodes filenames as latin1 by default
      limits: { fileSize: maxBytes, files: MAX_FILES, fields: 5, parts: MAX_FILES + 5 },
    });
  } catch {
    return reply(400, { error: t(lang, 'up.notMultipart') });
  }

  const unfinished = new Map(); // part path → write stream
  const saved = [];
  const jobs = [];
  let failure = null;
  let finished = false;

  function cleanup() {
    for (const [part, out] of unfinished) discard(out, part);
    unfinished.clear();
  }

  function finish(status, payload) {
    if (finished) return;
    finished = true;
    cleanup();
    if (status === 413) {
      // Don't read gigabytes we're going to throw away: answer, then drop the connection.
      res.setHeader('Connection', 'close');
      res.once('finish', () => req.destroy());
      req.unpipe(bb);
    }
    reply(status, payload);
  }

  // Client went away or the server is stopping: remove partial files. This watches the
  // response, not the request: req emits 'close' after every fully-read body (Node >= 16).
  res.on('close', () => {
    if (!finished) {
      finished = true;
      cleanup();
    }
  });

  bb.on('file', (_field, file, info) => {
    if (!info.filename) return file.resume(); // empty <input type="file">
    const name = sanitizeFileName(info.filename);
    const part = path.join(dir, `.${name}.${crypto.randomBytes(4).toString('hex')}.part`);
    const out = fs.createWriteStream(part, { flags: 'wx' });
    unfinished.set(part, out);
    let size = 0;
    file.on('data', (c) => {
      size += c.length;
      onBytes(c.length, 'in'); // live speed (plan 06)
    });
    file.on('limit', () => {
      failure = { status: 413, error: tooBig };
      finish(413, { error: tooBig, files: saved });
    });

    jobs.push(
      new Promise((resolve) => {
        file.pipe(out);
        out.on('error', () => {
          failure ??= { status: 500, error: saveFailed };
          resolve();
        });
        out.on('finish', async () => {
          if (file.truncated || finished) return resolve();
          let final;
          try {
            final = await reserveName(dir, name);
            await fs.promises.rename(part, final); // replaces our own empty placeholder
            unfinished.delete(part);
            saved.push({ name: path.basename(final), size });
          } catch {
            if (final) fs.rm(final, { force: true }, () => {});
            failure ??= { status: 500, error: saveFailed };
          }
          resolve();
        });
      })
    );
  });

  bb.on('filesLimit', () => (failure ??= { status: 413, error: t(lang, 'up.tooMany', { max: MAX_FILES }) }));
  bb.on('error', () => finish(400, { error: t(lang, 'up.malformed') }));
  bb.on('close', async () => {
    await Promise.all(jobs);
    if (failure) return finish(failure.status, { error: failure.error, files: saved });
    if (!saved.length) return finish(400, { error: t(lang, 'up.noFile') });
    finish(201, { files: saved });
  });

  req.pipe(bb);
}

/** Free bytes on the volume holding `dir`. */
async function freeBytesOf(dir) {
  const s = await fs.promises.statfs(dir);
  return s.bavail * s.bsize;
}

module.exports = { handleUpload, sanitizeFileName, reserveName, freeBytesOf, formatLimit, MAX_FILES };
