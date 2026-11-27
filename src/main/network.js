'use strict';

// Network interfaces → URLs other devices can open (plan 04).

const os = require('os');

// Virtual is checked first: Hyper-V/WSL adapters are called "vEthernet (…)".
const KINDS = [
  ['virtual', /vethernet|vmware|virtualbox|vbox|hyper-v|wsl|docker|^br-|^virbr|^veth/i],
  ['wifi', /wi-?fi|wlan|wireless|^wl/i],
  ['ethernet', /ethernet|^eth\d|^en/i],
];
const ORDER = { wifi: 0, ethernet: 1, other: 2, virtual: 3 };

/** @param {string} name  interface name, e.g. "Wi-Fi" or "vEthernet (WSL)" */
function classify(name) {
  const hit = KINDS.find(([, re]) => re.test(name));
  return hit ? hit[0] : 'other';
}

/**
 * One URL per active, non-internal IPv4 address. Best guess for "the" URL is first and `primary`.
 * @param {number} port  the port actually bound
 * @param {() => NodeJS.Dict<os.NetworkInterfaceInfo[]>} [getInterfaces]
 * @returns {{ name: string, address: string, url: string, kind: string, primary: boolean }[]}
 */
function getLanUrls(port, getInterfaces = os.networkInterfaces) {
  const urls = [];
  for (const [name, infos] of Object.entries(getInterfaces())) {
    for (const info of infos || []) {
      const isV4 = info.family === 'IPv4' || info.family === 4;
      if (!isV4 || info.internal || info.address.startsWith('169.254.')) continue; // APIPA: no DHCP
      urls.push({
        name,
        address: info.address,
        url: `http://${info.address}:${port}`,
        kind: classify(name),
        primary: false,
      });
    }
  }
  urls.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]); // stable: keeps OS order within a kind
  if (urls.length) (urls.find((u) => u.kind !== 'virtual') || urls[0]).primary = true;
  return urls;
}

/**
 * Re-read interfaces every `intervalMs` and report the URL list when it changes
 * (Wi-Fi reconnect, new DHCP lease, server port change). Empty list while `getPort()` is null.
 */
function createUrlWatcher({ getPort, getInterfaces = os.networkInterfaces, onChange, intervalMs = 5000 }) {
  let last = null;
  function check() {
    const port = getPort();
    const urls = port ? getLanUrls(port, getInterfaces) : [];
    const key = JSON.stringify(urls);
    if (key !== last) {
      last = key;
      onChange(urls);
    }
  }
  const timer = setInterval(check, intervalMs);
  timer.unref();
  check();
  return { check, stop: () => clearInterval(timer) };
}

module.exports = { getLanUrls, classify, createUrlWatcher };
