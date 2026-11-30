'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { validatePort, validateSettingsPatch } = require('../../src/shared/validate');

test('validatePort', async (t) => {
  const cases = [
    [1024, { ok: true, value: 1024 }],
    [3000, { ok: true, value: 3000 }],
    [65535, { ok: true, value: 65535 }],
    ['3000', { ok: true, value: 3000 }], // <input type="number"> gives strings
    [' 8080 ', { ok: true, value: 8080 }],
    [1023, { ok: false }],
    [80, { ok: false }],
    [0, { ok: false }],
    [-3000, { ok: false }],
    [65536, { ok: false }],
    [70000, { ok: false }],
    [3000.5, { ok: false }],
    ['3000.5', { ok: false }],
    ['3e3', { ok: false }],
    ['0x0bb8', { ok: false }],
    ['', { ok: false }],
    ['abc', { ok: false }],
    [NaN, { ok: false }],
    [Infinity, { ok: false }],
    [null, { ok: false }],
    [undefined, { ok: false }],
    [true, { ok: false }],
    [[3000], { ok: false }],
  ];
  for (const [input, expected] of cases) {
    await t.test(JSON.stringify(input) ?? String(input), () => {
      const r = validatePort(input);
      assert.strictEqual(r.ok, expected.ok);
      if (expected.ok) assert.strictEqual(r.value, expected.value);
      else assert.strictEqual(r.error, 'Enter a whole number from 1024 to 65535.');
    });
  }
});

test('validateSettingsPatch: accepts known keys, coerces values', () => {
  assert.deepStrictEqual(validateSettingsPatch({ port: '8080' }), { ok: true, value: { port: 8080 } });
});

test('validateSettingsPatch: rejects bad values, unknown keys and non-objects', () => {
  assert.deepStrictEqual(validateSettingsPatch({ port: 80 }), {
    ok: false,
    error: 'Enter a whole number from 1024 to 65535.',
  });
  assert.deepStrictEqual(validateSettingsPatch({ shares: [] }), {
    ok: false,
    error: 'Unknown setting: shares',
  });
  assert.deepStrictEqual(validateSettingsPatch({ __proto__: { port: 3000 } }), { ok: true, value: {} });
  for (const bad of [null, 'port', 3000, []]) {
    assert.deepStrictEqual(validateSettingsPatch(bad), { ok: false, error: 'Invalid settings.' });
  }
});

test('port bounds match constants.js', () => {
  const { PORT_MIN, PORT_MAX } = require('../../src/shared/constants');
  assert.strictEqual(validatePort(PORT_MIN).ok, true);
  assert.strictEqual(validatePort(PORT_MIN - 1).ok, false);
  assert.strictEqual(validatePort(PORT_MAX).ok, true);
  assert.strictEqual(validatePort(PORT_MAX + 1).ok, false);
});

test('validateSettingsPatch: allowUpload must be a real boolean', () => {
  assert.deepStrictEqual(validateSettingsPatch({ allowUpload: false }), { ok: true, value: { allowUpload: false } });
  assert.deepStrictEqual(validateSettingsPatch({ port: 8080, allowUpload: true }), {
    ok: true,
    value: { port: 8080, allowUpload: true },
  });
  for (const bad of ['false', 0, 1, null, 'yes']) {
    assert.deepStrictEqual(validateSettingsPatch({ allowUpload: bad }), { ok: false, error: 'Expected on or off.' });
  }
});

test('validateSettingsPatch: stats takes a subset of the three show* booleans', () => {
  assert.deepStrictEqual(validateSettingsPatch({ stats: { showSpeed: false } }), {
    ok: true,
    value: { stats: { showSpeed: false } },
  });
  assert.deepStrictEqual(validateSettingsPatch({ stats: { showDevices: true, showSpeed: false, showUptime: true } }).ok, true);
  for (const bad of [{ showSpeed: 'no' }, { showColors: true }, null, [], 'x']) {
    assert.strictEqual(validateSettingsPatch({ stats: bad }).ok, false, JSON.stringify(bad));
  }
});

test('validateSettingsPatch: language is vi or en; introSeen is a boolean (plan 14)', () => {
  assert.deepStrictEqual(validateSettingsPatch({ language: 'en' }), { ok: true, value: { language: 'en' } });
  assert.deepStrictEqual(validateSettingsPatch({ language: 'vi' }), { ok: true, value: { language: 'vi' } });
  for (const bad of ['fr', '', 'EN', 1, null, ['vi']]) {
    assert.strictEqual(validateSettingsPatch({ language: bad }).ok, false, JSON.stringify(bad));
  }
  assert.deepStrictEqual(validateSettingsPatch({ introSeen: true }), { ok: true, value: { introSeen: true } });
  assert.strictEqual(validateSettingsPatch({ introSeen: 'yes' }).ok, false);
});
