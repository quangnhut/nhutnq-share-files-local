'use strict';

const test = require('node:test');
const assert = require('node:assert');
const i18n = require('../../src/shared/i18n');

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

test('vi is the default; both languages listed', () => {
  assert.strictEqual(i18n.DEFAULT_LANGUAGE, 'vi');
  assert.deepStrictEqual(i18n.LANGUAGES, ['vi', 'en']);
});

test('vi and en have exactly the same keys and placeholders', () => {
  const { vi, en } = i18n.STRINGS;
  assert.deepStrictEqual(Object.keys(vi).sort(), Object.keys(en).sort());
  for (const key of Object.keys(vi)) {
    assert.ok(vi[key].trim() && en[key].trim(), `${key} is empty`);
    assert.deepStrictEqual(placeholders(vi[key]), placeholders(en[key]), `placeholders differ: ${key}`);
  }
  // Count forms come in pairs.
  for (const key of Object.keys(vi)) {
    if (key.endsWith('.one')) assert.ok(Object.hasOwn(vi, key.replace(/one$/, 'other')), key);
  }
});

test('t: fills placeholders, falls back to vi then the key, never throws', () => {
  assert.strictEqual(i18n.t('en', 'server.running', { port: 3000 }), 'Running on port 3000');
  assert.strictEqual(i18n.t('vi', 'server.running', { port: 3000 }), 'Đang chạy trên cổng 3000');
  assert.strictEqual(i18n.t('fr', 'server.stopped'), 'Đã dừng', 'unknown language → vi');
  assert.strictEqual(i18n.t(undefined, 'server.stopped'), 'Đã dừng');
  assert.strictEqual(i18n.t('en', 'no.such.key'), 'no.such.key');
  assert.strictEqual(i18n.t('en', 'server.running'), 'Running on port {port}', 'missing var left as is');
  assert.strictEqual(i18n.t('en', 'urls.thisPcOnly', { url: '$&{x}' }), 'This PC only: $&{x}');
});

test('tn: picks the count form', () => {
  assert.strictEqual(i18n.tn('en', 'stats.devices', 1), '● 1 device');
  assert.strictEqual(i18n.tn('en', 'stats.devices', 0), '● 0 devices');
  assert.strictEqual(i18n.tn('vi', 'stats.devices', 3), '● 3 thiết bị');
});

test('serverError: ports-in-use gets the range, anything else the raw detail', () => {
  const ports = { errorCode: 'PORTS_IN_USE', errorPorts: { from: 3000, to: 3019 }, error: 'x' };
  assert.strictEqual(
    i18n.serverError('en', ports),
    'Ports 3000–3019 are all in use. Choose another port in Settings.'
  );
  assert.match(i18n.serverError('vi', ports), /^Các cổng 3000–3019/);
  assert.strictEqual(
    i18n.serverError('en', { errorCode: 'EADDRNOTAVAIL', error: 'listen EADDRNOTAVAIL' }),
    "Couldn't start the server: listen EADDRNOTAVAIL"
  );
});

test('normalizeLanguage', () => {
  assert.strictEqual(i18n.normalizeLanguage('en'), 'en');
  for (const bad of ['fr', '', null, 1, {}]) assert.strictEqual(i18n.normalizeLanguage(bad), 'vi');
});
