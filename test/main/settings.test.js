'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createSettingsStore, DEFAULTS } = require('../../src/main/settings');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'nsf-settings-'));
}

test('returns defaults when no file exists', () => {
  const store = createSettingsStore(tmpDir());
  assert.deepStrictEqual(store.load(), DEFAULTS);
});

test('save then load round-trips', () => {
  const store = createSettingsStore(tmpDir());
  const s = store.load();
  s.port = 8080;
  s.shares.push({ id: 'abc123', name: 'Movies', path: 'D:\\Movies' });
  store.save(s);
  assert.strictEqual(store.load().port, 8080);
  assert.deepStrictEqual(store.load().shares, s.shares);
});

test('merges partial file over defaults and drops wrong types / unknown keys', () => {
  const dir = tmpDir();
  fs.writeFileSync(
    path.join(dir, 'settings.json'),
    JSON.stringify({ port: '9000', stats: { showSpeed: false }, junk: 1 })
  );
  const s = createSettingsStore(dir).load();
  assert.strictEqual(s.port, DEFAULTS.port);
  assert.strictEqual(s.stats.showSpeed, false);
  assert.strictEqual(s.stats.showDevices, true);
  assert.ok(!('junk' in s));
});

test('corrupt file is backed up and defaults are used', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'settings.json'), '{not json');
  const s = createSettingsStore(dir).load();
  assert.deepStrictEqual(s, DEFAULTS);
  const files = fs.readdirSync(dir);
  assert.ok(files.some((f) => f.startsWith('settings.json.corrupt-')));
  assert.ok(!files.includes('settings.json'));
});

test('save leaves no temp file behind', () => {
  const dir = tmpDir();
  createSettingsStore(dir).save(DEFAULTS);
  assert.deepStrictEqual(fs.readdirSync(dir), ['settings.json']);
});

test('load returns a copy, not the shared defaults object', () => {
  const store = createSettingsStore(tmpDir());
  store.load().shares.push('x');
  assert.deepStrictEqual(DEFAULTS.shares, []);
});

test('uploads from other devices are off by default (product decision)', () => {
  assert.strictEqual(DEFAULTS.allowUpload, false);
  assert.strictEqual(createSettingsStore(tmpDir()).load().allowUpload, false);
});

test('Vietnamese is the default language, also for files saved before plan 14', () => {
  assert.strictEqual(DEFAULTS.language, 'vi');
  assert.strictEqual(DEFAULTS.introSeen, false);
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ version: 1, port: 4000 }));
  assert.strictEqual(createSettingsStore(dir).load().language, 'vi');
});

test('an unknown language in the file falls back to Vietnamese', () => {
  const dir = tmpDir();
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ language: 'fr' }));
  assert.strictEqual(createSettingsStore(dir).load().language, 'vi');
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ language: 'en' }));
  assert.strictEqual(createSettingsStore(dir).load().language, 'en');
});
