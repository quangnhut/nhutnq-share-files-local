'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { parseRange } = require('../../src/main/server/download');
const { lookup } = require('../../src/main/server/mime');
const { createFileServer } = require('../../src/main/server/server');

test('parseRange', async (t) => {
  const size = 1000;
  const cases = [
    [undefined, null],
    ['', null],
    ['bytes=0-99', { start: 0, end: 99 }],
    ['bytes=900-', { start: 900, end: 999 }],
    ['bytes=-100', { start: 900, end: 999 }],
    ['bytes=-5000', { start: 0, end: 999 }], // suffix longer than file → whole file
    ['bytes=500-5000', { start: 500, end: 999 }], // end clamped
    ['bytes=999-999', { start: 999, end: 999 }],
    [' bytes=0-0 ', { start: 0, end: 0 }],
    ['bytes=1000-', 'unsatisfiable'],
    ['bytes=1000-1001', 'unsatisfiable'],
    ['bytes=-0', 'unsatisfiable'],
    ['bytes=5-1', null], // last < first: invalid → ignore
    ['bytes=-', null],
    ['bytes=abc', null],
    ['items=0-10', null],
    ['bytes=0-10,20-30', null], // multiple ranges: send the whole file
  ];
  for (const [header, expected] of cases) {
    await t.test(String(header), () => assert.deepStrictEqual(parseRange(header, size), expected));
  }
  await t.test('empty file', () => assert.strictEqual(parseRange('bytes=0-', 0), 'unsatisfiable'));
  await t.test('offsets past 4 GiB', () =>
    assert.deepStrictEqual(parseRange('bytes=4294967296-', 5 * 1024 ** 3), {
      start: 4294967296,
      end: 5 * 1024 ** 3 - 1,
    })
  );
});

test('mime lookup: inline only for script-free types', () => {
  assert.deepStrictEqual(lookup('Clip.MP4'), { type: 'video/mp4', kind: 'video', inline: true });
  assert.deepStrictEqual(lookup('a.jpg'), { type: 'image/jpeg', kind: 'image', inline: true });
  assert.strictEqual(lookup('notes.txt').type, 'text/plain; charset=utf-8');
  for (const risky of ['x.html', 'x.htm', 'x.svg', 'x.xml', 'x.js', 'noext']) {
    assert.strictEqual(lookup(risky).inline, false, risky);
  }
  assert.deepStrictEqual(lookup('noext'), { type: 'application/octet-stream', kind: 'other', inline: false });
});

// --- HTTP ---
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-dl-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const DIGITS = '0123456789'.repeat(100); // 1000 bytes
fs.writeFileSync(path.join(tmp, 'digits.txt'), DIGITS);
fs.writeFileSync(path.join(tmp, 'clip.mp4'), 'fake video');
fs.writeFileSync(path.join(tmp, 'page.html'), '<script>alert(1)</script>');
fs.writeFileSync(path.join(tmp, 'empty.bin'), '');
fs.writeFileSync(path.join(tmp, 'Ảnh gia đình 2024.jpg'), 'img');
fs.closeSync(fs.openSync(path.join(tmp, 'huge.bin'), 'w'));
fs.truncateSync(path.join(tmp, 'huge.bin'), 5 * 1024 ** 3); // sparse 5 GiB

let server;
let port;
test.before(async () => {
  server = createFileServer({
    getShares: () => [{ id: 'dl0001', name: 'DL', path: tmp }],
    getPort: () => 0,
    host: '127.0.0.1',
  });
  ({ port } = await server.start());
});
test.after(() => server.stop());

function get(p, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method, headers, agent: false }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () =>
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() })
      );
    });
    req.on('error', reject);
    req.end();
  });
}

test('full download has type, length, validators and attachment', async () => {
  const r = await get('/s/dl0001/digits.txt');
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body, DIGITS);
  assert.strictEqual(r.headers['content-type'], 'text/plain; charset=utf-8');
  assert.strictEqual(r.headers['content-length'], '1000');
  assert.strictEqual(r.headers['accept-ranges'], 'bytes');
  assert.match(r.headers.etag, /^"[0-9a-f]+-[0-9a-f]+"$/);
  assert.ok(r.headers['last-modified']);
  assert.match(r.headers['content-disposition'], /^attachment; filename="digits.txt"/);
});

test('ranges: 206 with Content-Range; suffix; open-ended; invalid → 416', async () => {
  const a = await get('/s/dl0001/digits.txt', { headers: { Range: 'bytes=10-19' } });
  assert.strictEqual(a.status, 206);
  assert.strictEqual(a.body, '0123456789');
  assert.strictEqual(a.headers['content-range'], 'bytes 10-19/1000');
  assert.strictEqual(a.headers['content-length'], '10');

  const b = await get('/s/dl0001/digits.txt', { headers: { Range: 'bytes=-3' } });
  assert.strictEqual(b.status, 206);
  assert.strictEqual(b.body, '789');

  const c = await get('/s/dl0001/digits.txt', { headers: { Range: 'bytes=995-' } });
  assert.strictEqual(c.body, '56789');

  const d = await get('/s/dl0001/digits.txt', { headers: { Range: 'bytes=1000-' } });
  assert.strictEqual(d.status, 416);
  assert.strictEqual(d.headers['content-range'], 'bytes */1000');
  assert.strictEqual(d.body, '');

  const e = await get('/s/dl0001/empty.bin', { headers: { Range: 'bytes=0-' } });
  assert.strictEqual(e.status, 416);
});

test('range past 4 GiB in a 5 GiB file', async () => {
  const r = await get('/s/dl0001/huge.bin', { headers: { Range: 'bytes=5368709000-' } });
  assert.strictEqual(r.status, 206);
  assert.strictEqual(r.headers['content-range'], 'bytes 5368709000-5368709119/5368709120');
  assert.strictEqual(r.body.length, 120);
});

test('If-Range with a stale ETag sends the whole file', async () => {
  const r = await get('/s/dl0001/digits.txt', { headers: { Range: 'bytes=0-9', 'If-Range': '"stale"' } });
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.body.length, 1000);
});

test('If-None-Match → 304 without body', async () => {
  const { headers } = await get('/s/dl0001/digits.txt', { method: 'HEAD' });
  const r = await get('/s/dl0001/digits.txt', { headers: { 'If-None-Match': headers.etag } });
  assert.strictEqual(r.status, 304);
  assert.strictEqual(r.body, '');
  assert.strictEqual(r.headers.etag, headers.etag);
});

test('HEAD: headers only, ranges honoured', async () => {
  const r = await get('/s/dl0001/digits.txt', { method: 'HEAD', headers: { Range: 'bytes=0-9' } });
  assert.strictEqual(r.status, 206);
  assert.strictEqual(r.headers['content-length'], '10');
  assert.strictEqual(r.body, '');
});

test('?inline=1: inline for safe types, still attachment for HTML', async () => {
  const v = await get('/s/dl0001/clip.mp4?inline=1');
  assert.strictEqual(v.headers['content-type'], 'video/mp4');
  assert.match(v.headers['content-disposition'], /^inline; /);

  const h = await get('/s/dl0001/page.html?inline=1');
  assert.match(h.headers['content-disposition'], /^attachment; /);
  assert.strictEqual(h.headers['x-content-type-options'], 'nosniff');
});

test('Unicode name downloads with the right filename*', async () => {
  const r = await get(`/s/dl0001/${encodeURIComponent('Ảnh gia đình 2024.jpg')}`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers['content-type'], 'image/jpeg');
  assert.match(
    r.headers['content-disposition'],
    /filename="_nh gia __nh 2024\.jpg"; filename\*=UTF-8''%E1%BA%A2nh%20gia%20%C4%91%C3%ACnh%202024\.jpg$/
  );
});
