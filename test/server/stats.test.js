'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { createStats, normalizeIp } = require('../../src/main/server/stats');

function clock(start = 1_000_000) {
  let t = start;
  return { now: () => t, advance: (ms) => (t += ms) };
}

test('normalizeIp', () => {
  assert.strictEqual(normalizeIp('::ffff:192.168.1.5'), '192.168.1.5');
  assert.strictEqual(normalizeIp('192.168.1.5'), '192.168.1.5');
  assert.strictEqual(normalizeIp('fe80::1%12'), 'fe80::1');
  assert.strictEqual(normalizeIp('FE80::ABCD'), 'fe80::abcd');
  assert.strictEqual(normalizeIp(undefined), '');
});

test('devices: unique IPs seen in the last 60 s; IPv4-mapped counts as the same device', () => {
  const c = clock();
  const s = createStats({ now: c.now });
  s.reset();
  s.recordRequest('192.168.1.5');
  s.recordRequest('::ffff:192.168.1.5');
  s.recordRequest('192.168.1.9');
  assert.strictEqual(s.snapshot().devices, 2);

  c.advance(59_999);
  assert.strictEqual(s.snapshot().devices, 2, 'still within 60 s');
  s.recordRequest('192.168.1.9'); // .9 stays active
  c.advance(1);
  assert.strictEqual(s.snapshot().devices, 1, '.5 expired at exactly 60 s');
  c.advance(60_000);
  assert.strictEqual(s.snapshot().devices, 0);
});

test('speed: bytes over the last 2 complete seconds ÷ 2, per direction', () => {
  const c = clock(10_000); // aligned to a second boundary
  const s = createStats({ now: c.now });
  s.reset();
  s.recordBytes(1_000_000, 'out');
  s.recordBytes(500, 'in');
  c.advance(1000);
  s.recordBytes(3_000_000, 'out');
  c.advance(1000);
  // complete seconds: [10s] = 1 MB out, [11s] = 3 MB out → 2 MB/s
  let snap = s.snapshot();
  assert.strictEqual(snap.speedOut, 2_000_000);
  assert.strictEqual(snap.speedIn, 250);

  s.recordBytes(9_999_999, 'out'); // current, incomplete second isn't counted yet
  assert.strictEqual(s.snapshot().speedOut, 2_000_000);

  c.advance(3000);
  snap = s.snapshot();
  assert.strictEqual(snap.speedOut, 0, 'old seconds drop out of the window');
  assert.strictEqual(snap.totalOut, 1_000_000 + 3_000_000 + 9_999_999);
  assert.strictEqual(snap.totalIn, 500);
});

test('uptime counts from reset(); zero before', () => {
  const c = clock();
  const s = createStats({ now: c.now });
  assert.strictEqual(s.snapshot().uptimeMs, 0);
  s.reset();
  c.advance(5_500);
  assert.strictEqual(s.snapshot().uptimeMs, 5_500);
});

test('reset() clears everything; stop() zeroes the snapshot', () => {
  const c = clock();
  const s = createStats({ now: c.now });
  s.reset();
  s.recordRequest('192.168.1.5');
  s.recordBytes(100, 'out');
  c.advance(10_000);
  s.reset();
  assert.deepStrictEqual(s.snapshot(), {
    devices: 0,
    speedOut: 0,
    speedIn: 0,
    uptimeMs: 0,
    totalOut: 0,
    totalIn: 0,
  });
  s.recordRequest('192.168.1.5');
  s.stop();
  assert.deepStrictEqual(s.snapshot(), {
    devices: 0,
    speedOut: 0,
    speedIn: 0,
    uptimeMs: 0,
    totalOut: 0,
    totalIn: 0,
  });
});

test('many devices over time do not grow memory forever (old entries pruned)', () => {
  const c = clock();
  const s = createStats({ now: c.now });
  s.reset();
  for (let i = 0; i < 5000; i++) {
    s.recordRequest(`10.0.${i >> 8}.${i & 255}`);
    c.advance(100);
  }
  assert.ok(s.snapshot().devices <= 600, 'only the last 60 s worth');
  assert.ok(s._trackedDevices() <= 601);
});
