'use strict';

const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const {
  isPrivateIp,
  isAllowedHost,
  withLanGuard,
  securityHeaders,
} = require('../../src/main/server/lan-guard');

test('isPrivateIp', async (t) => {
  const cases = [
    // IPv4 private / local
    ['127.0.0.1', true],
    ['127.255.255.254', true],
    ['10.0.0.1', true],
    ['10.255.255.255', true],
    ['172.16.0.1', true],
    ['172.31.255.255', true],
    ['192.168.0.1', true],
    ['192.168.1.20', true],
    ['169.254.10.10', true],
    // IPv4 public / edges
    ['172.15.255.255', false],
    ['172.32.0.1', false],
    ['192.169.0.1', false],
    ['11.0.0.1', false],
    ['8.8.8.8', false],
    ['100.64.0.1', false], // CGNAT is not "your LAN"
    ['0.0.0.0', false],
    ['255.255.255.255', false],
    // IPv6
    ['::1', true],
    ['fe80::1', true],
    ['fe80::1%12', true],
    ['FE80::abcd:1', true],
    ['fd12:3456:789a::1', true],
    ['fc00::1', true],
    ['2001:4860:4860::8888', false],
    ['::', false],
    // IPv4-mapped IPv6
    ['::ffff:192.168.1.5', true],
    ['::ffff:c0a8:105', true],
    ['::ffff:127.0.0.1', true],
    ['::ffff:8.8.8.8', false],
    // garbage
    ['', false],
    ['localhost', false],
    ['192.168.1', false],
    ['192.168.1.256', false],
    [undefined, false],
    [null, false],
  ];
  for (const [ip, expected] of cases) {
    await t.test(String(ip), () => assert.strictEqual(isPrivateIp(ip), expected));
  }
});

test('isAllowedHost', async (t) => {
  const opts = { hostname: 'MyPC' };
  const cases = [
    ['192.168.1.5:3000', true],
    ['192.168.1.5', true],
    ['127.0.0.1:3000', true],
    ['localhost:3000', true],
    ['LOCALHOST', true],
    ['[fe80::1]:3000', true],
    ['[::1]', true],
    ['mypc:3000', true],
    ['MYPC.local', true],
    ['mypc.local:3019', true],
    ['evil.com', false],
    ['attacker.com:3000', false],
    ['192.168.1.5.nip.io', false],
    ['mypc.evil.com', false],
    ['localhost.evil.com', false],
    ['[evil.com]:3000', false],
    ['fe80::1', false], // IPv6 in Host must be bracketed
    ['192.168.1.5:abc', false],
    ['', false],
    [undefined, false],
  ];
  for (const [host, expected] of cases) {
    await t.test(String(host), () => assert.strictEqual(isAllowedHost(host, opts), expected));
  }
});

/** Start a guarded server on a random port. */
async function startGuarded(guardOpts) {
  const rejects = [];
  const server = http.createServer(
    withLanGuard((req, res) => res.end('ok'), {
      hostname: 'MyPC',
      onReject: (r) => rejects.push(r),
      ...guardOpts,
    })
  );
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, rejects, port: server.address().port };
}

function get(port, headers = {}) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: '/', headers }, (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      })
      .on('error', reject);
  });
}

test('withLanGuard: local client with good Host passes, with security headers', async () => {
  const { server, port } = await startGuarded();
  try {
    const res = await get(port);
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body, 'ok');
    assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
    assert.strictEqual(res.headers['referrer-policy'], 'no-referrer');
    assert.strictEqual(res.headers['x-frame-options'], 'DENY');
    assert.strictEqual(res.headers['cross-origin-resource-policy'], 'same-origin');
    assert.match(res.headers['content-security-policy'], /default-src 'self'/);
    assert.strictEqual(res.headers['access-control-allow-origin'], undefined);
  } finally {
    server.close();
  }
});

test('withLanGuard: public remote address gets 403', async () => {
  const { server, port, rejects } = await startGuarded({ getRemoteAddress: () => '8.8.8.8' });
  try {
    const res = await get(port);
    assert.strictEqual(res.status, 403);
    assert.match(res.body, /LAN access only/);
    assert.deepStrictEqual(
      rejects.map((r) => [r.ip, r.reason]),
      [['8.8.8.8', 'remote-address']]
    );
  } finally {
    server.close();
  }
});

test('withLanGuard: foreign Host header gets 403 (DNS rebinding)', async () => {
  const { server, port, rejects } = await startGuarded();
  try {
    const res = await get(port, { Host: 'attacker.com' });
    assert.strictEqual(res.status, 403);
    assert.strictEqual(rejects[0].reason, 'host-header');
    assert.strictEqual(res.headers['x-content-type-options'], 'nosniff');
  } finally {
    server.close();
  }
});

test('securityHeaders never sets CORS headers', () => {
  const set = {};
  securityHeaders({ setHeader: (k, v) => (set[k.toLowerCase()] = v) });
  assert.ok(!Object.keys(set).some((k) => k.startsWith('access-control-')));
});
