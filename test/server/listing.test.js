'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { sortEntries, parseListQuery, isHidden, PAGE_SIZE } = require('../../src/main/server/listing');
const { createFileServer } = require('../../src/main/server/server');

const e = (name, isDir, size, mtime) => ({ name, isDir, size, mtime });
const sample = [
  e('b.txt', false, 300, 3),
  e('Zeta', true, 0, 1),
  e('a10.mp4', false, 100, 2),
  e('a2.mp4', false, 200, 4),
  e('alpha', true, 0, 5),
];
const names = (list) => list.map((x) => x.name);

test('sortEntries: folders first, natural name order by default', () => {
  assert.deepStrictEqual(names(sortEntries(sample, { sort: 'name', order: 'asc' })), [
    'alpha',
    'Zeta',
    'a2.mp4',
    'a10.mp4',
    'b.txt',
  ]);
});

test('sortEntries: by size / date, desc; folders stay first', () => {
  assert.deepStrictEqual(names(sortEntries(sample, { sort: 'size', order: 'desc' })), [
    'alpha', // folders tie on size 0 → name order
    'Zeta',
    'b.txt',
    'a2.mp4',
    'a10.mp4',
  ]);
  assert.deepStrictEqual(names(sortEntries(sample, { sort: 'date', order: 'asc' })), [
    'Zeta',
    'alpha',
    'a10.mp4',
    'b.txt',
    'a2.mp4',
  ]);
  assert.deepStrictEqual(names(sortEntries(sample, { sort: 'name', order: 'desc' })), [
    'Zeta',
    'alpha',
    'b.txt',
    'a10.mp4',
    'a2.mp4',
  ]);
});

test('parseListQuery: defaults and garbage', () => {
  const q = (s) => parseListQuery(new URLSearchParams(s));
  assert.deepStrictEqual(q(''), { sort: 'name', order: 'asc', page: 1 });
  assert.deepStrictEqual(q('sort=size&order=desc&page=3'), { sort: 'size', order: 'desc', page: 3 });
  assert.deepStrictEqual(q('sort=evil&order=up&page=-2'), { sort: 'name', order: 'asc', page: 1 });
  assert.deepStrictEqual(q('page=1.5'), { sort: 'name', order: 'asc', page: 1 });
  assert.deepStrictEqual(q('page=abc'), { sort: 'name', order: 'asc', page: 1 });
});

test('isHidden', () => {
  for (const n of [
    '.git',
    '.DS_Store',
    'desktop.ini',
    'Thumbs.db',
    '$RECYCLE.BIN',
    'System Volume Information',
    'pagefile.sys',
    'hiberfil.sys',
  ]) {
    assert.strictEqual(isHidden(n), true, n);
  }
  for (const n of ['Movies', 'readme.txt', 'thumbs.dbx']) assert.strictEqual(isHidden(n), false, n);
});

// --- HTTP ---
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-list-'));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const share = path.join(tmp, 'Share');
const many = path.join(share, 'Many');
fs.mkdirSync(path.join(share, 'Sub', 'Deeper'), { recursive: true });
fs.mkdirSync(many);
fs.mkdirSync(path.join(share, '$RECYCLE.BIN'));
fs.writeFileSync(path.join(share, 'desktop.ini'), '');
fs.writeFileSync(path.join(share, '.hidden'), '');
fs.writeFileSync(path.join(share, 'small.txt'), 'x');
fs.writeFileSync(path.join(share, 'big.mp4'), Buffer.alloc(5000));
fs.writeFileSync(path.join(share, '<img src=x onerror=alert(1)>.txt'), '');
for (let i = 1; i <= 2500; i++) fs.writeFileSync(path.join(many, `f${i}.txt`), '');

let server;
let port;
let language = 'en';
test.before(async () => {
  server = createFileServer({
    getShares: () => [
      { id: 'lst001', name: 'Share', path: share },
      { id: 'gone01', name: 'Unplugged', path: path.join(tmp, 'nope') },
    ],
    getPort: () => 0,
    host: '127.0.0.1',
    getLanguage: () => language, // English unless a test switches it (plan 14)
  });
  ({ port } = await server.start());
});
test.after(() => server.stop());

function get(p) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: '127.0.0.1', port, path: p, agent: false }, (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (c) => (body += c));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
      })
      .on('error', reject);
  });
}
const rowCount = (html) => (html.match(/<li class="row/g) || []).length;

test('share list shows item counts and missing shares', async () => {
  const r = await get('/');
  assert.strictEqual(r.status, 200);
  assert.match(r.body, /Share<\/span>\s*<span class="meta">5 items<\/span>/); // Sub, Many, small, big, <img…>
  assert.match(r.body, /Unplugged<\/span>\s*<span class="meta">Not available<\/span>/);
});

test('folder page: hidden entries skipped, names escaped, sort links, view link', async () => {
  const r = await get('/s/lst001/');
  assert.strictEqual(r.status, 200);
  assert.doesNotMatch(r.body, /desktop\.ini|RECYCLE|\.hidden/);
  assert.match(r.body, /&lt;img src=x onerror=alert\(1\)&gt;\.txt/);
  assert.doesNotMatch(r.body, /<img src=x/);
  assert.match(r.body, /href="\?sort=size&amp;order=asc"/);
  assert.match(r.body, /href="big\.mp4\?inline=1"/, 'video gets a View link');
  assert.doesNotMatch(r.body, /href="small\.txt\?inline=1"[^>]*>View[\s\S]*href="&lt;img/, 'sanity');
  assert.strictEqual(rowCount(r.body), 5);
});

test('sorting via query works without JS', async () => {
  const r = await get('/s/lst001/?sort=size&order=desc');
  const order = [...r.body.matchAll(/<span class="name">([^<]+)<\/span>/g)].map((m) => m[1]);
  assert.deepStrictEqual(order.slice(0, 4), ['Many', 'Sub', 'big.mp4', 'small.txt']);
});

test('pagination: 1000 rows per page, pager links keep the sort', async () => {
  assert.strictEqual(PAGE_SIZE, 1000);
  const p1 = await get('/s/lst001/Many/');
  assert.strictEqual(rowCount(p1.body), 1000);
  assert.match(p1.body, /Page 1 of 3/);
  assert.match(p1.body, /href="\?sort=name&amp;order=asc&amp;page=2"[^>]*>Next/);
  const p3 = await get('/s/lst001/Many/?page=3');
  assert.strictEqual(rowCount(p3.body), 500);
  assert.match(p3.body, />f2500\.txt</);
  const beyond = await get('/s/lst001/Many/?page=99');
  assert.strictEqual(rowCount(beyond.body), 500, 'page past the end shows the last page');
});

test('breadcrumb links each level', async () => {
  const r = await get('/s/lst001/Sub/Deeper/');
  assert.match(r.body, /<a href="\/">Home<\/a>/);
  assert.match(r.body, /<a href="\/s\/lst001\/">Share<\/a>/);
  assert.match(r.body, /<a href="\/s\/lst001\/Sub\/">Sub<\/a>/);
  assert.match(r.body, /aria-current="page">Deeper</);
});

test('assets: versioned links, long cache, no external URLs; app favicon', async () => {
  const page = await get('/s/lst001/');
  const css = page.body.match(/href="(\/_assets\/app\.css\?v=[0-9a-f]+)"/);
  const js = page.body.match(/src="(\/_assets\/app\.js\?v=[0-9a-f]+)"/);
  assert.ok(css && js, 'page links versioned css and js');
  assert.doesNotMatch(page.body, /https?:\/\//);

  const c = await get(css[1]);
  assert.strictEqual(c.status, 200);
  assert.strictEqual(c.headers['content-type'], 'text/css; charset=utf-8');
  assert.match(c.headers['cache-control'], /max-age=31536000, immutable/);
  const j = await get(js[1]);
  assert.strictEqual(j.headers['content-type'], 'text/javascript; charset=utf-8');

  assert.strictEqual((await get('/_assets/nope.js')).status, 404);
  assert.strictEqual((await get('/_assets/../server.js')).status, 404);
  const logo = page.body.match(/<img class="logo" src="(\/_assets\/logo\.png\?v=[0-9a-f]+)"/);
  assert.ok(logo, 'header shows the logo');
  const l = await new Promise((resolve) =>
    http.get({ host: '127.0.0.1', port, path: logo[1], agent: false }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ headers: res.headers, body: Buffer.concat(chunks) }));
    })
  );
  assert.strictEqual(l.headers['content-type'], 'image/png');
  assert.match(l.headers['cache-control'], /immutable/);
  assert.deepStrictEqual([...l.body.subarray(1, 4)], [...Buffer.from('PNG')]);

  const fav = await get('/favicon.ico');
  assert.strictEqual(fav.status, 200);
  assert.strictEqual(fav.headers['content-type'], 'image/x-icon');
  assert.match(fav.headers['cache-control'], /max-age=86400/);
});

test('Vietnamese pages: lang attribute, labels, UTF-8, same CSP (plan 14)', async () => {
  language = 'vi';
  try {
    const home = await get('/');
    assert.match(home.body, /<html lang="vi">/);
    assert.match(home.body, /<h1 class="title">Thư mục chia sẻ<\/h1>/);
    assert.match(home.body, /Share<\/span>\s*<span class="meta">5 mục<\/span>/);
    assert.match(home.body, /Unplugged<\/span>\s*<span class="meta">Không khả dụng<\/span>/);
    assert.match(home.headers['content-type'], /charset=utf-8/);

    const folder = await get('/s/lst001/');
    assert.match(folder.body, /<a href="\/">Trang chủ<\/a>/);
    assert.match(folder.body, /placeholder="Lọc trang này"/);
    assert.match(folder.body, />Kích thước</);
    assert.match(folder.body, /2 thư mục, 3 tệp/);
    assert.match(folder.body, />Xem<\/a>/);
    assert.match(
      folder.headers['content-security-policy'],
      /^default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'$/
    );

    const pages = await get('/s/lst001/Many/');
    assert.match(pages.body, /Trang 1\/3/);
    assert.match(pages.body, />Sau →<\/a>/);

    const missing = await get('/s/nope00/');
    assert.strictEqual(missing.status, 404);
    assert.match(missing.body, /<p>Không tìm thấy<\/p>/);
  } finally {
    language = 'en';
  }
  // Switching back needs no restart.
  assert.match((await get('/')).body, /<html lang="en">[\s\S]*Shared folders/);
});
