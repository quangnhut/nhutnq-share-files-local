'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const { listenWithFallback } = require('../../src/main/server/listen');

const HOST = '127.0.0.1';

/** Occupy a port with a dummy server. Port 0 = OS picks a random free port. */
function occupy(port) {
  return new Promise((resolve, reject) => {
    const s = http.createServer();
    s.once('error', reject);
    s.listen(port, HOST, () => resolve(s));
  });
}

const close = (...servers) => Promise.all(servers.map((s) => new Promise((r) => s.close(r))));

test('uses the start port when it is free', async () => {
  const probe = await occupy(0);
  const base = probe.address().port;
  await close(probe);

  const server = http.createServer();
  try {
    assert.strictEqual(await listenWithFallback(server, { host: HOST, startPort: base, attempts: 3 }), base);
    assert.strictEqual(server.address().port, base);
  } finally {
    await close(server);
  }
});

test('skips busy ports and returns the one actually bound', async () => {
  const busy1 = await occupy(0);
  const base = busy1.address().port;
  const busy2 = await occupy(base + 1);

  const server = http.createServer();
  try {
    const port = await listenWithFallback(server, { host: HOST, startPort: base, attempts: 5 });
    assert.strictEqual(port, base + 2);
    assert.strictEqual(server.address().port, base + 2);
    assert.strictEqual(server.listenerCount('error'), 0, 'no leftover error listeners');
  } finally {
    await close(server, busy1, busy2);
  }
});

test('all ports busy: readable error naming the range', async () => {
  const busy1 = await occupy(0);
  const base = busy1.address().port;
  const busy2 = await occupy(base + 1);

  const server = http.createServer();
  try {
    await assert.rejects(listenWithFallback(server, { host: HOST, startPort: base, attempts: 2 }), {
      code: 'PORTS_IN_USE',
      message: `Ports ${base}–${base + 1} are all in use. Choose another port in Settings.`,
      ports: { from: base, to: base + 1 }, // the UI words it in its own language (plan 14)
    });
    assert.strictEqual(server.listening, false);
  } finally {
    await close(busy1, busy2);
  }
});

test('EACCES (e.g. Windows reserved range) also moves on to the next port', async (t) => {
  // Ports < 1024 give EACCES for unprivileged users on Linux/macOS.
  const probe = http.createServer();
  const bindable = await new Promise((resolve) => {
    probe.once('error', () => resolve(false));
    probe.listen(1023, HOST, () => probe.close(() => resolve(true)));
  });
  if (bindable) return t.skip('port 1023 is bindable here, cannot provoke EACCES');

  const server = http.createServer();
  try {
    const port = await listenWithFallback(server, { host: HOST, startPort: 1023, attempts: 30 });
    assert.ok(port >= 1024 && port <= 1052, `got ${port}`);
  } finally {
    await close(server);
  }
});

test('other errors reject at once without trying more ports', async () => {
  const server = http.createServer();
  // 192.0.2.1 is TEST-NET-1: never assigned to this machine → EADDRNOTAVAIL, no network traffic.
  await assert.rejects(listenWithFallback(server, { host: '192.0.2.1', startPort: 40000, attempts: 20 }), {
    code: 'EADDRNOTAVAIL',
  });
});

test('range is capped at 65535', async () => {
  let busy1, busy2;
  try {
    busy1 = await occupy(65534);
    busy2 = await occupy(65535);
  } catch {
    if (busy1) await close(busy1);
    return; // ports taken by something else on this machine; nothing to assert
  }
  const server = http.createServer();
  try {
    await assert.rejects(listenWithFallback(server, { host: HOST, startPort: 65534, attempts: 20 }), {
      message: 'Ports 65534–65535 are all in use. Choose another port in Settings.',
    });
  } finally {
    await close(busy1, busy2);
  }
});
