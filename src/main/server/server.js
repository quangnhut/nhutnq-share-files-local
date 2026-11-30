'use strict';

// The LAN file server: start/stop/status. No Electron imports (testable in plain Node).

const http = require('http');
const { withLanGuard } = require('./lan-guard');
const { listenWithFallback } = require('./listen');
const { createRouter } = require('./router');
const { freeBytesOf } = require('./upload');
const { createStats } = require('./stats');
const { MAX_UPLOAD_BYTES } = require('../../shared/constants');
const { DEFAULT_LANGUAGE } = require('../../shared/i18n');

const MAX_REJECTIONS = 50;

/**
 * @param {{
 *   getShares: () => { id: string, name: string, path: string }[],
 *   getPort: () => number,               // requested base port, read at each start
 *   host?: string,
 *   getAllowUpload?: () => boolean,       // read on every upload, no restart needed
 *   getLanguage?: () => string,           // 'vi' | 'en', read on every request (plan 14)
 *   upload?: { maxBytes?: number, getFreeBytes?: (dir: string) => Promise<number> }, // tests override
 *   getRemoteAddress?: (req: import('http').IncomingMessage) => string | undefined, // tests only
 * }} deps
 */
function createFileServer({
  getShares,
  getPort,
  host = '0.0.0.0',
  getAllowUpload = () => false,
  getLanguage = () => DEFAULT_LANGUAGE,
  upload = {},
  getRemoteAddress,
}) {
  const uploadOpts = { maxBytes: MAX_UPLOAD_BYTES, getFreeBytes: freeBytesOf, ...upload };
  const stats = createStats();
  const remoteOf = getRemoteAddress || ((req) => req.socket.remoteAddress);
  /** @type {http.Server | null} */
  let server = null;
  let port = null;
  let requestedPort = null;
  let startedAt = null;
  /** Recent requests refused by the LAN guard, newest last (diagnostics). */
  const rejections = [];

  function onReject(info) {
    rejections.push(info);
    if (rejections.length > MAX_REJECTIONS) rejections.shift();
  }

  /** @returns {Promise<{ port: number, requestedPort: number }>} */
  async function start() {
    if (server) throw new Error('Server is already running.');
    requestedPort = getPort();
    const router = createRouter({
      getShares,
      getAllowUpload,
      getLanguage,
      upload: uploadOpts,
      onBytes: stats.recordBytes,
    });
    // Only requests the LAN guard lets through count as devices.
    const counted = (req, res) => {
      stats.recordRequest(remoteOf(req));
      router(req, res);
    };
    const s = http.createServer(withLanGuard(counted, { onReject, getRemoteAddress }));
    s.requestTimeout = 0; // large uploads (plan 11) can take a long time
    s.headersTimeout = 30_000;
    s.keepAliveTimeout = 5_000;
    port = await listenWithFallback(s, { host, startPort: requestedPort });
    server = s;
    startedAt = Date.now();
    stats.reset();
    return { port, requestedPort };
  }

  /** Stops accepting connections and cuts open ones (keep-alive, running downloads). */
  async function stop() {
    if (!server) return;
    const s = server;
    server = null;
    port = null;
    startedAt = null;
    stats.stop();
    await new Promise((resolve) => {
      s.close(() => resolve());
      s.closeAllConnections();
    });
  }

  function status() {
    return { running: !!server, port, requestedPort, startedAt };
  }

  return { start, stop, status, stats: stats.snapshot, rejections: () => [...rejections] };
}

module.exports = { createFileServer };
