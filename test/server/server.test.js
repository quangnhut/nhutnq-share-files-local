'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const net = require('net');
const { createFileServer } = require('../../src/main/server/server');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-server-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const movies = path.join(tmp, 'Movies');
fs.mkdirSync(path.join(movies, 'Kids'), { recursive: true });
fs.writeFileSync(path.join(movies, 'hello.txt'), 'hello world');
fs.writeFileSync(path.join(movies, 'Ảnh <b>.txt'), 'x');
fs.writeFileSync(path.join(movies, 'Kids', 'cartoon.mp4'), 'vid');
fs.writeFileSync(path.join(tmp, 'secret.txt'), 'top secret');
const big = path.join(movies, 'big.bin');
fs.writeFileSync(big, Buffer.alloc(64 * 1024 * 1024)); // big enough to stall on backpressure

function makeServer(extra = {}) {
  let shares = [{ id: 'mov123', name: 'Movies', path: movies }];
  const server = createFileServer({
    getShares: () => shares,
    getPort: () => 0, // OS picks a free port
    host: '127.0.0.1',
    getLanguage: () => 'en',
    ...extra,
  });
  return { server, setShares: (s) => (shares = s) };
}

function request(port, urlPath, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      { host: '127.0.0.1', port, path: urlPath, method, headers, agent: false },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() })
        );
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function portIsFree(port) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
  });
}

test('start, browse, download, stop frees the port', async () => {
  const { server } = makeServer();
  const { port } = await server.start();
  assert.ok(port > 0);
  assert.strictEqual(server.status().running, true);
  assert.ok(server.status().startedAt);

  const home = await request(port, '/');
  assert.strictEqual(home.status, 200);
  assert.match(home.body, /href="\/s\/mov123\/"/);
  assert.match(home.body, /Movies/);
  assert.strictEqual(home.headers['x-content-type-options'], 'nosniff'); // LAN guard is in front

  const folder = await request(port, '/s/mov123/');
  assert.strictEqual(folder.status, 200);
  assert.match(folder.body, /href="Kids\/"/);
  assert.match(folder.body, /href="hello\.txt"/);
  assert.match(folder.body, /Ảnh &lt;b&gt;\.txt/, 'names are HTML-escaped');
  assert.ok(folder.body.indexOf('Kids') < folder.body.indexOf('hello.txt'), 'folders first');

  const file = await request(port, '/s/mov123/hello.txt');
  assert.strictEqual(file.status, 200);
  assert.strictEqual(file.body, 'hello world');
  assert.strictEqual(file.headers['content-length'], '11');
  assert.match(file.headers['content-disposition'], /^attachment; filename="hello.txt"/);

  const unicode = await request(port, `/s/mov123/${encodeURIComponent('Ảnh <b>.txt')}`);
  assert.match(unicode.headers['content-disposition'], /filename\*=UTF-8''%E1%BA%A2nh%20%3Cb%3E\.txt/);

  const head = await request(port, '/s/mov123/hello.txt', { method: 'HEAD' });
  assert.strictEqual(head.status, 200);
  assert.strictEqual(head.body, '');

  await server.stop();
  assert.strictEqual(server.status().running, false);
  assert.ok(await portIsFree(port), 'port is reusable right after stop');
  await assert.rejects(request(port, '/'), { code: 'ECONNREFUSED' });
});

test('redirects add the trailing slash for folders', async () => {
  const { server } = makeServer();
  const { port } = await server.start();
  try {
    const a = await request(port, '/s/mov123');
    assert.strictEqual(a.status, 301);
    assert.strictEqual(a.headers.location, '/s/mov123/');
    const b = await request(port, '/s/mov123/Kids');
    assert.strictEqual(b.status, 301);
    assert.strictEqual(b.headers.location, '/s/mov123/Kids/');
  } finally {
    await server.stop();
  }
});

test('404s: unknown share, missing file, traversal, file with trailing slash', async () => {
  const { server } = makeServer();
  const { port } = await server.start();
  try {
    for (const p of [
      '/nope',
      '/s/zzz999/',
      '/s/mov123/missing.txt',
      '/s/mov123/../secret.txt',
      '/s/mov123/%2e%2e/secret.txt',
      '/s/mov123/..%5csecret.txt',
      '/s/mov123/hello.txt/',
    ]) {
      const r = await request(port, p);
      assert.strictEqual(r.status, 404, p);
      assert.doesNotMatch(r.body, /top secret/);
      assert.ok(!r.body.includes(tmp), `no absolute path leaked for ${p}`);
    }
  } finally {
    await server.stop();
  }
});

test('a removed share returns 404 immediately, no restart', async () => {
  const { server, setShares } = makeServer();
  const { port } = await server.start();
  try {
    assert.strictEqual((await request(port, '/s/mov123/')).status, 200);
    setShares([]);
    assert.strictEqual((await request(port, '/s/mov123/')).status, 404);
    assert.match((await request(port, '/')).body, /No folders shared yet/);
  } finally {
    await server.stop();
  }
});

test('methods other than GET/HEAD get 405', async () => {
  const { server } = makeServer();
  const { port } = await server.start();
  try {
    const r = await request(port, '/', { method: 'DELETE' });
    assert.strictEqual(r.status, 405);
    assert.strictEqual(r.headers.allow, 'GET, HEAD');
  } finally {
    await server.stop();
  }
});

test('non-LAN client gets 403 and is recorded', async () => {
  const { server } = makeServer({ getRemoteAddress: () => '203.0.113.9' });
  const { port } = await server.start();
  try {
    assert.strictEqual((await request(port, '/')).status, 403);
    assert.deepStrictEqual(
      server.rejections().map((r) => [r.ip, r.reason]),
      [['203.0.113.9', 'remote-address']]
    );
  } finally {
    await server.stop();
  }
});

test('stop while a large download is streaming ends it promptly', async () => {
  const { server } = makeServer();
  const { port } = await server.start();

  const closed = new Promise((resolve) => {
    const req = http.get({ host: '127.0.0.1', port, path: '/s/mov123/big.bin', agent: false }, (res) => {
      res.once('data', async () => {
        res.pause(); // stop reading → server blocks on backpressure mid-file
        const t0 = Date.now();
        await server.stop();
        resolve({ stopMs: Date.now() - t0, res });
      });
    });
    req.on('error', () => {});
  });

  const { stopMs, res } = await closed;
  assert.ok(stopMs < 2000, `stop took ${stopMs} ms`);
  // A paused client never reads far enough to see the server's FIN (it sits behind buffered
  // data), so 'close' could wait forever. Resume and read up to the cut.
  res.resume();
  await new Promise((r) => (res.destroyed ? r() : res.once('close', r)));
  assert.strictEqual(res.complete, false, 'download was cut, not completed');
  assert.ok(await portIsFree(port));
});

test('start twice throws; stop when stopped is a no-op', async () => {
  const { server } = makeServer();
  await server.stop();
  await server.start();
  try {
    await assert.rejects(server.start(), /already running/);
  } finally {
    await server.stop();
  }
});

test('reports requested vs actual port after fallback', async () => {
  const blocker = net.createServer();
  await new Promise((r) => blocker.listen(0, '127.0.0.1', r));
  const busy = blocker.address().port;
  const { server } = makeServer({ getPort: () => busy });
  try {
    const { port, requestedPort } = await server.start();
    assert.strictEqual(requestedPort, busy);
    assert.notStrictEqual(port, busy);
    assert.deepStrictEqual([server.status().requestedPort, server.status().port], [busy, port]);
  } finally {
    await server.stop();
    blocker.close();
  }
});
