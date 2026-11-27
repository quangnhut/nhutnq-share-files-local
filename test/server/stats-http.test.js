'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { createFileServer } = require('../../src/main/server/server');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-stats-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
fs.writeFileSync(path.join(tmp, 'file.bin'), Buffer.alloc(100_000, 7));

let remote = '192.168.1.50';
const server = createFileServer({
  getShares: () => [{ id: 'sts001', name: 'S', path: tmp }],
  getPort: () => 0,
  host: '127.0.0.1',
  getAllowUpload: () => true,
  getRemoteAddress: () => remote,
});
let port;
test.before(async () => ({ port } = await server.start()));
test.after(() => server.stop());

function request(method, p, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method, headers, agent: false }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end(body);
  });
}

test('downloads count bytes out; each LAN client counts once as a device', async () => {
  assert.deepStrictEqual(server.stats().devices, 0);
  assert.strictEqual(await request('GET', '/s/sts001/file.bin'), 200);
  assert.strictEqual(await request('GET', '/s/sts001/file.bin'), 200);
  remote = '::ffff:192.168.1.51';
  assert.strictEqual(await request('GET', '/'), 200);
  const s = server.stats();
  assert.strictEqual(s.devices, 2);
  assert.strictEqual(s.totalOut, 200_000, 'file bytes, not page HTML');
});

test('uploads count bytes in', async () => {
  const b = '----x';
  const body = Buffer.concat([
    Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="up.bin"\r\n\r\n`),
    Buffer.alloc(4321, 1),
    Buffer.from(`\r\n--${b}--\r\n`),
  ]);
  const status = await request('POST', '/s/sts001/', body, {
    'Content-Type': `multipart/form-data; boundary=${b}`,
    'Content-Length': body.length,
    Accept: 'application/json',
  });
  assert.strictEqual(status, 201);
  assert.strictEqual(server.stats().totalIn, 4321, 'file bytes, not multipart framing');
});

test('requests the LAN guard refuses are not devices', async () => {
  const before = server.stats().devices;
  remote = '8.8.8.8';
  assert.strictEqual(await request('GET', '/'), 403);
  assert.strictEqual(server.stats().devices, before);
  remote = '192.168.1.50';
});

test('stop zeroes the stats; start begins a fresh uptime', async () => {
  await server.stop();
  assert.deepStrictEqual(server.stats(), {
    devices: 0,
    speedOut: 0,
    speedIn: 0,
    uptimeMs: 0,
    totalOut: 0,
    totalIn: 0,
  });
  ({ port } = await server.start());
  const s = server.stats();
  assert.strictEqual(s.totalOut, 0);
  assert.ok(s.uptimeMs >= 0 && s.uptimeMs < 1000);
});
