'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createSettingsStore } = require('../../src/main/settings');
const { createShareManager, defaultName, ShareError } = require('../../src/main/shares');

function setup({ platform = process.platform } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-shares-'));
  const store = createSettingsStore(path.join(root, 'userData'));
  const mk = (name) => {
    const p = path.join(root, name);
    fs.mkdirSync(p, { recursive: true });
    return p;
  };
  return { root, store, mk, shares: createShareManager({ store, platform }) };
}

function assertShareError(fn, code) {
  return assert.rejects(fn, (err) => err instanceof ShareError && err.code === code);
}

test('addShare: creates a share with a 6-char id and basename as name, and persists it', async () => {
  const { store, mk, shares } = setup();
  const movies = mk('Movies');
  const s = await shares.addShare(movies);
  assert.match(s.id, /^[a-z0-9]{6}$/);
  assert.strictEqual(s.name, 'Movies');
  assert.strictEqual(s.path, movies);
  assert.deepStrictEqual(store.load().shares, [s]);
});

test('ids are unique and stable across a fresh manager (restart)', async () => {
  const { store, mk, shares } = setup();
  const a = await shares.addShare(mk('A'));
  const b = await shares.addShare(mk('B'));
  assert.notStrictEqual(a.id, b.id);
  const again = createShareManager({ store });
  assert.deepStrictEqual(
    (await again.listShares()).map((s) => s.id),
    [a.id, b.id]
  );
});

test('addShare: same path twice is rejected', async () => {
  const { mk, shares } = setup();
  const p = mk('Music');
  await shares.addShare(p);
  await assertShareError(() => shares.addShare(p), 'ALREADY_SHARED');
  await assertShareError(() => shares.addShare(p + path.sep), 'ALREADY_SHARED');
});

test('addShare: on Windows, a duplicate that differs only in case is rejected', async () => {
  const { mk, shares } = setup({ platform: 'win32' });
  const p = mk('Docs');
  await shares.addShare(p);
  await assertShareError(() => shares.addShare(p.replace('Docs', 'DOCS')), 'ALREADY_SHARED');
});

test('addShare: a file or a missing path is rejected', async () => {
  const { root, shares } = setup();
  const file = path.join(root, 'a.txt');
  fs.writeFileSync(file, 'x');
  await assertShareError(() => shares.addShare(file), 'NOT_A_FOLDER');
  await assertShareError(() => shares.addShare(path.join(root, 'nope')), 'NOT_FOUND');
  await assertShareError(() => shares.addShare(''), 'INVALID');
  await assertShareError(() => shares.addShare(42), 'INVALID');
});

test('addShare: name clash gets a " (2)" suffix', async () => {
  const { mk, shares } = setup();
  const a = await shares.addShare(mk('x/Photos'));
  const b = await shares.addShare(mk('y/Photos'));
  const c = await shares.addShare(mk('z/photos'));
  assert.deepStrictEqual([a.name, b.name, c.name], ['Photos', 'Photos (2)', 'photos (3)']);
});

test('renameShare: trims, de-duplicates, rejects empty, persists', async () => {
  const { store, mk, shares } = setup();
  const a = await shares.addShare(mk('A'));
  const b = await shares.addShare(mk('B'));
  assert.strictEqual((await shares.renameShare(a.id, '  Films  ')).name, 'Films');
  assert.strictEqual((await shares.renameShare(b.id, 'Films')).name, 'Films (2)');
  assert.strictEqual((await shares.renameShare(a.id, 'Films')).name, 'Films'); // own name is not a clash
  await assertShareError(() => shares.renameShare(a.id, '   '), 'INVALID');
  await assertShareError(() => shares.renameShare('nope00', 'X'), 'UNKNOWN_SHARE');
  assert.deepStrictEqual(
    store.load().shares.map((s) => s.name),
    ['Films', 'Films (2)']
  );
});

test('removeShare: removes and persists; unknown id is rejected', async () => {
  const { store, mk, shares } = setup();
  const a = await shares.addShare(mk('A'));
  const b = await shares.addShare(mk('B'));
  await shares.removeShare(a.id);
  assert.deepStrictEqual(
    store.load().shares.map((s) => s.id),
    [b.id]
  );
  await assertShareError(() => shares.removeShare(a.id), 'UNKNOWN_SHARE');
});

test('listShares: flags folders that no longer exist', async () => {
  const { mk, shares } = setup();
  const usb = mk('USB');
  await shares.addShare(usb);
  assert.strictEqual((await shares.listShares())[0].missing, false);
  fs.rmSync(usb, { recursive: true });
  assert.strictEqual((await shares.listShares())[0].missing, true);
});

test('getShares: sync getter for the server reflects changes immediately', async () => {
  const { mk, shares } = setup();
  const a = await shares.addShare(mk('A'));
  assert.deepStrictEqual(
    shares.getShares().map((s) => s.id),
    [a.id]
  );
  await shares.removeShare(a.id);
  assert.deepStrictEqual(shares.getShares(), []);
});

test('defaultName', () => {
  assert.strictEqual(defaultName('D:\\', 'win32'), 'D');
  assert.strictEqual(defaultName('D:\\Movies', 'win32'), 'Movies');
  assert.strictEqual(defaultName('\\\\nas\\media\\Music', 'win32'), 'Music');
  assert.strictEqual(defaultName('/home/me/Music', 'linux'), 'Music');
  assert.strictEqual(defaultName('/', 'linux'), 'Root');
});

test('addMany: adds folders, skips files / missing / duplicates with a code and reason', async () => {
  const { root, mk, shares } = setup();
  const a = mk('Movies');
  const b = mk('Music');
  const file = path.join(root, 'a.txt');
  fs.writeFileSync(file, 'x');
  await shares.addShare(b);

  const { added, skipped } = await shares.addMany([a, file, path.join(root, 'nope'), b, a]);
  assert.deepStrictEqual(
    added.map((s) => s.name),
    ['Movies']
  );
  assert.deepStrictEqual(
    skipped.map((s) => [path.basename(s.path), s.code, s.reason]),
    [
      ['a.txt', 'NOT_A_FOLDER', 'Not a folder.'],
      ['nope', 'NOT_FOUND', 'Folder not found.'],
      ['Music', 'ALREADY_SHARED', 'Already shared.'],
      ['Movies', 'ALREADY_SHARED', 'Already shared.'], // same folder twice in one drop
    ]
  );
  assert.strictEqual(shares.getShares().length, 2);
});

test('addMany: non-array or non-string entries are skipped, not thrown', async () => {
  const { shares } = setup();
  assert.deepStrictEqual(await shares.addMany('nope'), { added: [], skipped: [] });
  const r = await shares.addMany([42, null]);
  assert.deepStrictEqual(
    r.skipped.map((s) => s.code),
    ['INVALID', 'INVALID']
  );
});
