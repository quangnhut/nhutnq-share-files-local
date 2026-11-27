'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { getLanUrls, classify, createUrlWatcher } = require('../../src/main/network');

const v4 = (address, extra = {}) => ({ address, family: 'IPv4', internal: false, ...extra });

// Typical Windows laptop: Wi-Fi + Hyper-V/WSL switch + VMware + loopback + APIPA + IPv6.
const windowsLaptop = {
  'vEthernet (WSL)': [v4('172.24.160.1')],
  'Loopback Pseudo-Interface 1': [v4('127.0.0.1', { internal: true })],
  'VMware Network Adapter VMnet8': [v4('192.168.75.1')],
  'Ethernet 2': [v4('169.254.12.7')], // no DHCP → APIPA, skipped
  'Wi-Fi': [{ address: 'fe80::1', family: 'IPv6', internal: false }, v4('192.168.1.20', { family: 4 })], // Node 18.0–18.3 used numeric family
  Ethernet: [v4('10.0.0.5')],
};

test('getLanUrls: filters, orders wifi → ethernet → other → virtual, marks primary', () => {
  const urls = getLanUrls(3001, () => windowsLaptop);
  assert.deepStrictEqual(
    urls.map((u) => [u.name, u.url, u.kind, u.primary]),
    [
      ['Wi-Fi', 'http://192.168.1.20:3001', 'wifi', true],
      ['Ethernet', 'http://10.0.0.5:3001', 'ethernet', false],
      ['vEthernet (WSL)', 'http://172.24.160.1:3001', 'virtual', false],
      ['VMware Network Adapter VMnet8', 'http://192.168.75.1:3001', 'virtual', false],
    ]
  );
});

test('getLanUrls: only virtual adapters → first one is still primary', () => {
  const urls = getLanUrls(3000, () => ({ 'vEthernet (Default Switch)': [v4('172.17.0.1')] }));
  assert.strictEqual(urls[0].primary, true);
});

test('getLanUrls: no usable interface → empty list', () => {
  assert.deepStrictEqual(
    getLanUrls(3000, () => ({ lo: [v4('127.0.0.1', { internal: true })] })),
    []
  );
});

test('classify', () => {
  const cases = [
    ['Wi-Fi', 'wifi'],
    ['Wi-Fi 2', 'wifi'],
    ['WLAN', 'wifi'],
    ['Wireless Network Connection', 'wifi'],
    ['wlp2s0', 'wifi'],
    ['Ethernet', 'ethernet'],
    ['Ethernet 3', 'ethernet'],
    ['eth0', 'ethernet'],
    ['enp3s0', 'ethernet'],
    ['vEthernet (WSL)', 'virtual'],
    ['vEthernet (Default Switch)', 'virtual'],
    ['VMware Network Adapter VMnet1', 'virtual'],
    ['VirtualBox Host-Only Network', 'virtual'],
    ['docker0', 'virtual'],
    ['br-1a2b3c', 'virtual'],
    ['virbr0', 'virtual'],
    ['veth12ab', 'virtual'],
    ['Tailscale', 'other'],
    ['Local Area Connection* 2', 'other'],
  ];
  for (const [name, kind] of cases) assert.strictEqual(classify(name), kind, name);
});

test('createUrlWatcher: calls onChange only when the list changes', async () => {
  let ifaces = { 'Wi-Fi': [v4('192.168.1.20')] };
  let port = 3000;
  const seen = [];
  const watcher = createUrlWatcher({
    getPort: () => port,
    getInterfaces: () => ifaces,
    onChange: (urls) => seen.push(urls.map((u) => u.url)),
    intervalMs: 10,
  });
  const tick = () => new Promise((r) => setTimeout(r, 30));
  try {
    await tick();
    assert.deepStrictEqual(seen, [['http://192.168.1.20:3000']], 'first list is reported once');
    await tick();
    assert.strictEqual(seen.length, 1, 'no repeat while unchanged');

    ifaces = { 'Wi-Fi': [v4('192.168.0.33')] }; // Wi-Fi reconnect, new DHCP lease
    await tick();
    assert.deepStrictEqual(seen.at(-1), ['http://192.168.0.33:3000']);

    port = null; // server stopped
    await tick();
    assert.deepStrictEqual(seen.at(-1), []);
  } finally {
    watcher.stop();
  }
});
