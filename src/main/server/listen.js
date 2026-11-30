'use strict';

// Auto port fallback (plan 08): try startPort, startPort+1, … until one binds.

const { PORT_FALLBACK_COUNT, PORT_MAX } = require('../../shared/constants');

// EACCES: Windows reserves port ranges (Hyper-V / WinNAT) and refuses them with EACCES.
const RETRYABLE = new Set(['EADDRINUSE', 'EACCES']);

function listenOnce(server, port, host) {
  return new Promise((resolve, reject) => {
    const onError = (err) => {
      server.off('listening', onListening);
      reject(err);
    };
    const onListening = () => {
      server.off('error', onError);
      resolve(server.address().port);
    };
    server.once('error', onError);
    server.once('listening', onListening);
    server.listen(port, host);
  });
}

/**
 * Listen on the first free port in startPort … startPort + attempts - 1 (capped at 65535).
 * @param {import('net').Server} server
 * @param {{ host?: string, startPort: number, attempts?: number }} opts
 * @returns {Promise<number>} the port actually bound
 */
async function listenWithFallback(server, { host = '0.0.0.0', startPort, attempts = PORT_FALLBACK_COUNT }) {
  const lastPort = Math.min(startPort + attempts - 1, PORT_MAX);
  for (let port = startPort; port <= lastPort; port++) {
    try {
      return await listenOnce(server, port, host);
    } catch (err) {
      if (!RETRYABLE.has(err.code)) throw err;
    }
  }
  const err = new Error(`Ports ${startPort}–${lastPort} are all in use. Choose another port in Settings.`);
  err.code = 'PORTS_IN_USE';
  err.ports = { from: startPort, to: lastPort }; // so the UI can say it in its own language (plan 14)
  throw err;
}

module.exports = { listenWithFallback };
