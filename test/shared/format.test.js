'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { formatBytes, formatDuration } = require('../../src/shared/format');

test('formatBytes: base 1024, one decimal above bytes', () => {
  const cases = [
    [0, '0 B'],
    [512, '512 B'],
    [1023, '1023 B'],
    [1024, '1.0 KB'],
    [1536, '1.5 KB'],
    [13_002_342, '12.4 MB'],
    [5 * 1024 ** 3, '5.0 GB'],
    [3 * 1024 ** 4, '3.0 TB'],
  ];
  for (const [n, s] of cases) assert.strictEqual(formatBytes(n), s, String(n));
});

test('formatDuration: hh:mm:ss, and Xd hh:mm past 24 h', () => {
  const cases = [
    [0, '00:00:00'],
    [999, '00:00:00'],
    [1000, '00:00:01'],
    [(1 * 3600 + 23 * 60 + 45) * 1000, '01:23:45'],
    [(23 * 3600 + 59 * 60 + 59) * 1000, '23:59:59'],
    [24 * 3600 * 1000, '1d 00:00'],
    [(2 * 86400 + 5 * 3600 + 7 * 60 + 30) * 1000, '2d 05:07'],
  ];
  for (const [ms, s] of cases) assert.strictEqual(formatDuration(ms), s, String(ms));
});
