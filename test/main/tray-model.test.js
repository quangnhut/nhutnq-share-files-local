'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { trayModel: model } = require('../../src/main/tray-model');

// The English tests below; Vietnamese ones at the end (plan 14).
const trayModel = (input) => model({ lang: 'en', ...input });

const labels = (m) => m.menu.map((i) => (i.type === 'separator' ? '---' : i.label));

test('stopped: grey icon, Start Server, no Copy URL', () => {
  const m = trayModel({ status: { state: 'stopped' } });
  assert.strictEqual(m.icon, 'idle');
  assert.strictEqual(m.tooltip, 'nhutnqShareFiles — Stopped');
  assert.deepStrictEqual(labels(m), ['Open nhutnqShareFiles', '---', 'Start Server', '---', 'Quit']);
  assert.deepStrictEqual(
    m.menu.filter((i) => i.action).map((i) => i.action),
    ['open', 'toggle', 'quit']
  );
});

test('running: green icon, address and device count in tooltip, Stop + Copy URL', () => {
  const m = trayModel({
    status: { state: 'running', port: 3000 },
    devices: 2,
    primaryUrl: 'http://192.168.1.20:3000',
  });
  assert.strictEqual(m.icon, 'running');
  assert.strictEqual(m.tooltip, 'nhutnqShareFiles — Running on 192.168.1.20:3000 · 2 devices');
  assert.deepStrictEqual(labels(m), [
    'Open nhutnqShareFiles',
    '---',
    'Stop Server',
    'Copy URL',
    '---',
    'Quit',
  ]);
  assert.strictEqual(m.menu.find((i) => i.label === 'Copy URL').action, 'copyUrl');
});

test('running: singular device, and no network → localhost', () => {
  assert.match(
    trayModel({ status: { state: 'running', port: 3000 }, devices: 1, primaryUrl: 'http://10.0.0.5:3000' })
      .tooltip,
    / · 1 device$/
  );
  const m = trayModel({ status: { state: 'running', port: 3001 }, devices: 0, primaryUrl: null });
  assert.strictEqual(m.tooltip, 'nhutnqShareFiles — Running on localhost:3001 · 0 devices');
  assert.ok(!labels(m).includes('Copy URL'), 'nothing useful to copy without a LAN address');
});

test('starting / stopping: busy item is disabled', () => {
  for (const state of ['starting', 'stopping']) {
    const m = trayModel({ status: { state } });
    const busy = m.menu.find((i) => i.action === 'toggle');
    assert.strictEqual(busy.enabled, false, state);
    assert.match(busy.label, /…$/);
  }
});

test('error: shows the message, offers Start again', () => {
  const m = trayModel({
    status: { state: 'error', errorCode: 'PORTS_IN_USE', errorPorts: { from: 3000, to: 3019 }, error: 'x' },
  });
  assert.strictEqual(m.icon, 'idle');
  assert.strictEqual(
    m.tooltip,
    'nhutnqShareFiles — Ports 3000–3019 are all in use. Choose another port in Settings.'
  );
  assert.ok(labels(m).includes('Start Server'));
});

test('tooltip stays under the Windows 127-character limit', () => {
  const m = trayModel({ status: { state: 'error', error: 'x'.repeat(300) } });
  assert.ok(m.tooltip.length <= 127, String(m.tooltip.length));
  assert.ok(m.tooltip.endsWith('…'));
});

test('Vietnamese (the default): menu and tooltip', () => {
  const stopped = model({ status: { state: 'stopped' } });
  assert.strictEqual(stopped.tooltip, 'nhutnqShareFiles — Đã dừng');
  assert.deepStrictEqual(labels(stopped), ['Mở nhutnqShareFiles', '---', 'Bật máy chủ', '---', 'Thoát']);

  const running = model({
    lang: 'vi',
    status: { state: 'running', port: 3000 },
    devices: 2,
    primaryUrl: 'http://192.168.1.20:3000',
  });
  assert.strictEqual(running.tooltip, 'nhutnqShareFiles — Đang chạy trên 192.168.1.20:3000 · 2 thiết bị');
  assert.deepStrictEqual(labels(running), [
    'Mở nhutnqShareFiles',
    '---',
    'Tắt máy chủ',
    'Sao chép địa chỉ',
    '---',
    'Thoát',
  ]);
  assert.strictEqual(model({ lang: 'vi', status: { state: 'starting' } }).menu[2].label, 'Đang khởi động…');
});
