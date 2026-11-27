'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { resolveSafePath, isInside } = require('../../src/main/server/safe-path');

// tmp/
//   share/  a.txt, sub/b.txt, "Ảnh gia đình 2024.jpg", "my file #1.txt", link-out -> ../secret
//   secret/ s.txt
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-safe-')));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const root = path.join(tmp, 'share');
fs.mkdirSync(path.join(root, 'sub'), { recursive: true });
fs.mkdirSync(path.join(tmp, 'secret'));
fs.writeFileSync(path.join(root, 'a.txt'), 'a');
fs.writeFileSync(path.join(root, 'sub', 'b.txt'), 'b');
fs.writeFileSync(path.join(root, 'Ảnh gia đình 2024.jpg'), 'img');
fs.writeFileSync(path.join(root, 'my file #1.txt'), 'x');
fs.writeFileSync(path.join(tmp, 'secret', 's.txt'), 'secret');
let canSymlink = true;
try {
  fs.symlinkSync(path.join(tmp, 'secret'), path.join(root, 'link-out'), 'dir');
} catch {
  canSymlink = false; // Windows without developer mode
}

test('valid paths resolve inside the share', async () => {
  assert.strictEqual(await resolveSafePath(root, ''), root);
  assert.strictEqual(await resolveSafePath(root, 'a.txt'), path.join(root, 'a.txt'));
  assert.strictEqual(await resolveSafePath(root, 'sub/'), path.join(root, 'sub'));
  assert.strictEqual(await resolveSafePath(root, 'sub/b.txt'), path.join(root, 'sub', 'b.txt'));
  assert.strictEqual(
    await resolveSafePath(root, encodeURIComponent('Ảnh gia đình 2024.jpg')),
    path.join(root, 'Ảnh gia đình 2024.jpg')
  );
  assert.strictEqual(await resolveSafePath(root, 'my%20file%20%231.txt'), path.join(root, 'my file #1.txt'));
  assert.strictEqual(await resolveSafePath(root, 'sub//b.txt'), path.join(root, 'sub', 'b.txt'));
});

test('traversal and malformed input resolve to null', async (t) => {
  const bad = [
    '..',
    '../secret/s.txt',
    'sub/../../secret/s.txt',
    '%2e%2e/secret/s.txt',
    '%2E%2E%2Fsecret%2Fs.txt',
    '..%2fsecret%2fs.txt',
    '..\\secret\\s.txt',
    '..%5csecret%5cs.txt',
    'sub%5c..%5c..%5csecret%5cs.txt',
    '/../secret/s.txt',
    'a.txt%00.jpg',
    '%E0%A4%A', // malformed percent-encoding
    'C:%5cWindows%5cwin.ini',
    'C:/Windows/win.ini',
    'a.txt:secret', // NTFS alternate data stream
    'CON',
    'nul.txt',
    'sub/COM1',
    'lpt9.log',
    'missing.txt',
    '%252e%252e/secret/s.txt', // double-encoded: a literal "%2e%2e" folder, which doesn't exist
  ];
  for (const rel of bad) {
    await t.test(rel, async () => assert.strictEqual(await resolveSafePath(root, rel), null));
  }
});

test('symlink pointing outside the share resolves to null', { skip: !canSymlink }, async () => {
  assert.strictEqual(await resolveSafePath(root, 'link-out/s.txt'), null);
  assert.strictEqual(await resolveSafePath(root, 'link-out'), null);
});

test('share root that is itself a symlink still works', { skip: !canSymlink }, async () => {
  const alias = path.join(tmp, 'alias');
  fs.symlinkSync(root, alias, 'dir');
  assert.strictEqual(await resolveSafePath(alias, 'a.txt'), path.join(root, 'a.txt'));
});

test('missing share root resolves to null', async () => {
  assert.strictEqual(await resolveSafePath(path.join(tmp, 'gone'), 'a.txt'), null);
});

test('isInside', () => {
  assert.strictEqual(isInside('/srv/share', '/srv/share', 'linux'), true);
  assert.strictEqual(isInside('/srv/share', '/srv/share/a', 'linux'), true);
  assert.strictEqual(isInside('/srv/share', '/srv/share2/a', 'linux'), false);
  assert.strictEqual(isInside('/srv/share', '/srv/Share/a', 'linux'), false);
  assert.strictEqual(isInside('C:\\Share', 'c:\\share\\a.txt', 'win32'), true);
  assert.strictEqual(isInside('C:\\Share', 'C:\\Share2\\a.txt', 'win32'), false);
  assert.strictEqual(isInside('D:\\', 'D:\\Movies\\x.mkv', 'win32'), true);
  assert.strictEqual(isInside('D:\\', 'E:\\x.mkv', 'win32'), false);
});
