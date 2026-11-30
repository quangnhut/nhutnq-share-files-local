'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { sanitizeFileName, reserveName } = require('../../src/main/server/upload');
const { createFileServer } = require('../../src/main/server/server');
const { MAX_UPLOAD_BYTES } = require('../../src/shared/constants');

test('MAX_UPLOAD_BYTES is 5000 MB', () => assert.strictEqual(MAX_UPLOAD_BYTES, 5000 * 1024 * 1024));

test('sanitizeFileName', async (t) => {
  const cases = [
    ['photo.jpg', 'photo.jpg'],
    ['C:\\Users\\me\\Desktop\\photo.jpg', 'photo.jpg'], // old browsers send the full path
    ['../../etc/passwd', 'passwd'],
    ['..\\..\\boot.ini', 'boot.ini'],
    ['a<b>c:d"e|f?g*h.txt', 'abcdefgh.txt'],
    ['tab\there\u0000.txt', 'tabhere.txt'],
    ['name. . .', 'name'],
    ['  spaced  .txt  ', 'spaced  .txt'],
    ['.htaccess', 'htaccess'], // no hidden uploads; dot-prefix is reserved for .part files
    ['...', 'upload'],
    ['', 'upload'],
    [undefined, 'upload'],
    ['CON', '_CON'],
    ['nul.txt', '_nul.txt'],
    ['com1.tar.gz', '_com1.tar.gz'],
    ['Ảnh gia đình 2024.jpg', 'Ảnh gia đình 2024.jpg'],
    ['A\u0301nh.jpg', 'Ánh.jpg'], // NFD → NFC
  ];
  for (const [input, expected] of cases) {
    await t.test(JSON.stringify(input) ?? 'undefined', () =>
      assert.strictEqual(sanitizeFileName(input), expected)
    );
  }
  await t.test('long names keep their extension', () => {
    const out = sanitizeFileName(`${'x'.repeat(400)}.mp4`);
    assert.ok(out.length <= 200, `length ${out.length}`);
    assert.ok(out.endsWith('.mp4'));
  });
});

test('reserveName: never reuses an existing name', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-reserve-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.txt'), 'old');
    const first = await reserveName(dir, 'a.txt');
    const second = await reserveName(dir, 'a.txt');
    const third = await reserveName(dir, 'noext');
    assert.deepStrictEqual(
      [first, second, third].map((p) => path.basename(p)),
      ['a (1).txt', 'a (2).txt', 'noext']
    );
    assert.strictEqual(fs.readFileSync(path.join(dir, 'a.txt'), 'utf8'), 'old');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// --- HTTP ---
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-up-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const shareDir = path.join(tmp, 'Inbox');
fs.mkdirSync(path.join(shareDir, 'Sub'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'outside.txt'), 'outside');

let allowUpload = true;
let language = 'en';
let freeBytes = Infinity;
let server;
let port;
test.before(async () => {
  server = createFileServer({
    getShares: () => [{ id: 'inb001', name: 'Inbox', path: shareDir }],
    getPort: () => 0,
    host: '127.0.0.1',
    getAllowUpload: () => allowUpload,
    getLanguage: () => language, // English unless a test switches it (plan 14)
    upload: { maxBytes: 1024, getFreeBytes: async () => freeBytes }, // test-size limit
  });
  ({ port } = await server.start());
});
test.after(() => server.stop());

const BOUNDARY = '----nsfTestBoundary';
function multipart(files) {
  const parts = files.map(({ name, content }) =>
    Buffer.concat([
      Buffer.from(
        `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: application/octet-stream\r\n\r\n`
      ),
      Buffer.isBuffer(content) ? content : Buffer.from(content),
      Buffer.from('\r\n'),
    ])
  );
  return Buffer.concat([...parts, Buffer.from(`--${BOUNDARY}--\r\n`)]);
}

function post(urlPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path: urlPath,
        method: 'POST',
        agent: false,
        headers: {
          'Content-Type': `multipart/form-data; boundary=${BOUNDARY}`,
          'Content-Length': body.length,
          Accept: 'application/json',
          ...headers,
        },
      },
      (res) => {
        let text = '';
        res.on('data', (c) => (text += c));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            // not JSON (HTML error page or redirect)
          }
          resolve({ status: res.statusCode, headers: res.headers, json, text });
        });
      }
    );
    req.on('error', reject);
    req.end(body);
  });
}

const listDir = (d = shareDir) => fs.readdirSync(d).sort();
const partFiles = (d = shareDir) => fs.readdirSync(d).filter((n) => n.endsWith('.part'));
async function waitFor(fn, ms = 2000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (fn()) return true;
    await new Promise((r) => setTimeout(r, 20));
  }
  return fn();
}

test('small file uploads with the right content; JSON 201', async () => {
  const r = await post('/s/inb001/', multipart([{ name: 'hello.txt', content: 'hello upload' }]));
  assert.strictEqual(r.status, 201);
  assert.deepStrictEqual(r.json, { files: [{ name: 'hello.txt', size: 12 }] });
  assert.strictEqual(fs.readFileSync(path.join(shareDir, 'hello.txt'), 'utf8'), 'hello upload');
  assert.deepStrictEqual(partFiles(), []);
});

test('same name twice → "a (1).txt", never overwrites', async () => {
  await post('/s/inb001/', multipart([{ name: 'a.txt', content: 'one' }]));
  const r = await post('/s/inb001/', multipart([{ name: 'a.txt', content: 'two' }]));
  assert.deepStrictEqual(
    r.json.files.map((f) => f.name),
    ['a (1).txt']
  );
  assert.strictEqual(fs.readFileSync(path.join(shareDir, 'a.txt'), 'utf8'), 'one');
  assert.strictEqual(fs.readFileSync(path.join(shareDir, 'a (1).txt'), 'utf8'), 'two');
});

test('several files in one request; into a subfolder; Unicode names', async () => {
  const r = await post(
    '/s/inb001/Sub/',
    multipart([
      { name: 'x.bin', content: Buffer.alloc(100, 1) },
      { name: 'Ảnh gia đình 2024.jpg', content: 'img' },
    ])
  );
  assert.strictEqual(r.status, 201);
  assert.deepStrictEqual(listDir(path.join(shareDir, 'Sub')), ['x.bin', 'Ảnh gia đình 2024.jpg'].sort());
});

test('oversize file → 413, no file and no .part left behind', async () => {
  const before = listDir();
  const r = await post('/s/inb001/', multipart([{ name: 'big.bin', content: Buffer.alloc(5000) }]));
  assert.strictEqual(r.status, 413);
  assert.match(r.json.error, /exceeds/);
  assert.ok(await waitFor(() => partFiles().length === 0), 'no .part left');
  assert.deepStrictEqual(listDir(), before);
});

test('X-File-Size over the limit → 413 before the body is read', async () => {
  const r = await post('/s/inb001/', multipart([{ name: 'b.bin', content: 'x' }]), {
    'X-File-Size': '999999',
  });
  assert.strictEqual(r.status, 413);
  assert.ok(!fs.existsSync(path.join(shareDir, 'b.bin')));
});

test('not enough free space → 507', async () => {
  freeBytes = 10;
  try {
    const r = await post('/s/inb001/', multipart([{ name: 'c.txt', content: 'too big for disk' }]));
    assert.strictEqual(r.status, 507);
    assert.ok(!fs.existsSync(path.join(shareDir, 'c.txt')));
  } finally {
    freeBytes = Infinity;
  }
});

test('client abort mid-upload → no .part left', async () => {
  const head = Buffer.from(
    `--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="aborted.bin"\r\n\r\n`
  );
  await new Promise((resolve) => {
    const req = http.request({
      host: '127.0.0.1',
      port,
      path: '/s/inb001/',
      method: 'POST',
      agent: false,
      headers: { 'Content-Type': `multipart/form-data; boundary=${BOUNDARY}`, 'Content-Length': 900 },
    });
    req.on('error', () => resolve());
    req.write(Buffer.concat([head, Buffer.alloc(300)]));
    setTimeout(async () => {
      await waitFor(() => partFiles().length === 1, 1000); // the .part exists while uploading
      req.destroy();
      resolve();
    }, 100);
  });
  assert.ok(await waitFor(() => partFiles().length === 0), 'part removed after abort');
  assert.ok(!listDir().some((n) => n.includes('aborted')));
});

test('traversal in filename stays inside the target folder', async () => {
  const r = await post('/s/inb001/Sub/', multipart([{ name: '../../outside.txt', content: 'evil' }]));
  assert.strictEqual(r.status, 201);
  assert.strictEqual(fs.readFileSync(path.join(tmp, 'outside.txt'), 'utf8'), 'outside');
  assert.strictEqual(fs.readFileSync(path.join(shareDir, 'Sub', 'outside.txt'), 'utf8'), 'evil');
});

test('traversal in the URL → 404', async () => {
  const r = await post('/s/inb001/..%2f/', multipart([{ name: 'z.txt', content: 'z' }]));
  assert.strictEqual(r.status, 404);
});

test('uploads disabled → 403', async () => {
  allowUpload = false;
  try {
    const r = await post('/s/inb001/', multipart([{ name: 'd.txt', content: 'd' }]));
    assert.strictEqual(r.status, 403);
    assert.ok(!fs.existsSync(path.join(shareDir, 'd.txt')));
  } finally {
    allowUpload = true;
  }
});

test('CSRF: cross-site Origin or Sec-Fetch-Site → 403; same origin → 201', async () => {
  const body = () => multipart([{ name: 'csrf.txt', content: 'c' }]);
  const evil = await post('/s/inb001/', body(), { Origin: 'http://evil.example' });
  assert.strictEqual(evil.status, 403);
  const nul = await post('/s/inb001/', body(), { Origin: 'null' });
  assert.strictEqual(nul.status, 403);
  const site = await post('/s/inb001/', body(), { 'Sec-Fetch-Site': 'cross-site' });
  assert.strictEqual(site.status, 403);
  assert.ok(!fs.existsSync(path.join(shareDir, 'csrf.txt')));

  const ok = await post('/s/inb001/', body(), {
    Origin: `http://127.0.0.1:${port}`,
    'Sec-Fetch-Site': 'same-origin',
  });
  assert.strictEqual(ok.status, 201);
});

test('no-JS form post → 303 back to the folder', async () => {
  const r = await post('/s/inb001/Sub/?sort=size', multipart([{ name: 'form.txt', content: 'f' }]), {
    Accept: 'text/html',
  });
  assert.strictEqual(r.status, 303);
  assert.strictEqual(r.headers.location, '/s/inb001/Sub/?sort=size');
});

test('bad requests: no file, not multipart, POST on a file → 400/400/405', async () => {
  const empty = await post('/s/inb001/', Buffer.from(`--${BOUNDARY}--\r\n`));
  assert.strictEqual(empty.status, 400);
  const notMp = await post('/s/inb001/', Buffer.from('x=1'), {
    'Content-Type': 'application/x-www-form-urlencoded',
  });
  assert.strictEqual(notMp.status, 400);
  const onFile = await post('/s/inb001/hello.txt', multipart([{ name: 'e.txt', content: 'e' }]));
  assert.strictEqual(onFile.status, 405);
});

test('folder page shows the upload form only when allowed', async () => {
  const page = (p) =>
    new Promise((resolve) =>
      http.get({ host: '127.0.0.1', port, path: p, agent: false }, (res) => {
        let b = '';
        res.on('data', (c) => (b += c));
        res.on('end', () => resolve(b));
      })
    );
  const on = await page('/s/inb001/');
  assert.match(
    on,
    /<form class="upload" method="post" enctype="multipart\/form-data" data-max-upload="1024" data-limit="1 KB">/
  );
  assert.match(on, /Max 1 KB per file/);
  // Strings for app.js ride along as a JSON data block, never as executable script (plan 14).
  const block = on.match(/<script type="application\/json" id="i18n">([^<]*)<\/script>/);
  assert.ok(block, 'i18n data block present');
  assert.strictEqual(JSON.parse(block[1])['up.waiting'], 'Waiting…');
  allowUpload = false;
  try {
    assert.doesNotMatch(await page('/s/inb001/'), /class="upload"/);
  } finally {
    allowUpload = true;
  }
});

test('Vietnamese: upload errors and the upload widget strings follow the PC language (plan 14)', async () => {
  language = 'vi';
  try {
    const big = await post('/s/inb001/', multipart([{ name: 'big.bin', content: Buffer.alloc(5000) }]));
    assert.strictEqual(big.status, 413);
    assert.strictEqual(big.json.error, 'Tệp vượt quá giới hạn 1 KB');
    assert.match(big.headers['content-type'], /charset=utf-8/);

    allowUpload = false;
    const off = await post('/s/inb001/', multipart([{ name: 'x.txt', content: 'x' }]));
    assert.strictEqual(off.json.error, 'Tính năng tải lên đang tắt trên máy tính.');
    allowUpload = true;

    const html = await new Promise((resolve) =>
      http.get({ host: '127.0.0.1', port, path: '/s/inb001/', agent: false }, (res) => {
        let b = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (b += c));
        res.on('end', () => resolve(b));
      })
    );
    assert.match(html, /Tối đa 1 KB mỗi tệp/);
    const block = html.match(/<script type="application\/json" id="i18n">([^<]*)<\/script>/);
    assert.strictEqual(JSON.parse(block[1])['up.waiting'], 'Đang chờ…');
  } finally {
    language = 'en';
    allowUpload = true;
  }
});

test('formatLimit shows the exact promise', () => {
  const { formatLimit } = require('../../src/main/server/upload');
  assert.strictEqual(formatLimit(MAX_UPLOAD_BYTES), '5000 MB');
  assert.strictEqual(formatLimit(1024), '1 KB');
  assert.strictEqual(formatLimit(1000), '1000 B');
});
