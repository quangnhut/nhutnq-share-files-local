# 04 — Auto-detected network URLs

**Depends on:** 03  ·  **Milestone:** M3

> README: *The app reads every active network interface (Wi-Fi, Ethernet, VMs) and shows you a clickable URL for each — copy with one click and paste on any device.*

## Goal
While the server runs, show one URL per active IPv4 interface, each with Copy and Open buttons. The Wi-Fi/Ethernet URL comes first.

## Design
- **`network.js`** → `getLanUrls(port)` returns `[{ name, address, url, kind, primary }]`.
  - Source: `os.networkInterfaces()`. Keep `family === 'IPv4'` (Node 18+ may report `4`) and `!internal`. Skip `169.254.*` (APIPA, no DHCP).
  - `kind` guessed from the interface name: `/wi-?fi|wlan|wireless/i` → wifi, `/ethernet|eth|en\d/i` → ethernet, `/vethernet|vmware|virtualbox|hyper-v|wsl|docker|vbox/i` → virtual, else other.
  - Sort: wifi, ethernet, other, virtual. The first non-virtual one is `primary`.
  - URL: `http://<address>:<port>` (port is the **actual** port, plan 08).
- **Refresh:** re-read interfaces every 5 s while running, and push `network:urls` only when the list changes (e.g. Wi-Fi reconnect, new DHCP lease).
- **Renderer:** the primary URL is large with a "Recommended" tag. Others are smaller, labelled with the interface name, and virtual adapters are dimmed with a "virtual" tag.
  - **Copy** → `navigator.clipboard.writeText`, button shows "Copied ✓" for 1.5 s.
  - **Open** → `api.openExternal(url)`. Main allows it only if the URL matches a current LAN URL.
- **No interfaces:** show "No network connection — connect to Wi-Fi to share" plus `http://localhost:<port>` for local testing.

## Steps
- [ ] `network.js` + `test/main/network.test.js` (inject a fake `networkInterfaces`: Wi-Fi + vEthernet + loopback + APIPA → correct order/filter)
- [ ] IPC `network:urls` (invoke + push) and polling while running
- [ ] Renderer URL list with Copy/Open
- [ ] `shell.openExternal` allow-list in main

## Acceptance criteria
- On a laptop with Wi-Fi + Hyper-V, the Wi-Fi URL is first and marked Recommended, and vEthernet is dimmed
- Copy puts the exact URL on the clipboard
- Switching Wi-Fi networks updates the URL within about 5 s without restarting the server
- The URL port matches the actual listening port, including after fallback
