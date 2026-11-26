'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { isAllowedAppUrl } = require('../../src/main/outbound-guard');

test('isAllowedAppUrl', async (t) => {
  const cases = [
    ['file:///C:/app/src/renderer/index.html', true],
    ['devtools://devtools/bundled/inspector.html', true],
    ['data:image/png;base64,AAAA', true],
    ['blob:file:///1234', true],
    ['http://localhost:3000/', true],
    ['http://127.0.0.1:3000/s/abc/', true],
    ['http://[::1]:3000/', true],
    ['http://192.168.1.20:3000/', true],
    ['http://10.0.0.5:3001/x', true],
    ['https://example.com/', false],
    ['http://8.8.8.8/', false],
    ['https://fonts.googleapis.com/css', false],
    ['http://192.168.1.20.nip.io/', false],
    ['ws://evil.com/', false],
    ['ftp://192.168.1.2/', false],
    ['not a url', false],
  ];
  for (const [url, expected] of cases) {
    await t.test(url, () => assert.strictEqual(isAllowedAppUrl(url), expected));
  }
});
