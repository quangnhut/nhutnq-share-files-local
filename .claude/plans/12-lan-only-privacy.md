# 12 — LAN-only privacy guard

**Depends on:** 01  ·  **Milestone:** M1

> Product requirement: *LAN only — 100% private, no cloud.*

## Goal
The server refuses any request that doesn't come from the local network, resists DNS rebinding, and sends hardened headers. The app as a whole makes no outbound connections.

## Design
### `server/lan-guard.js`
- `isPrivateIp(ip)`, pure and table-tested:
  - strip the `::ffff:` prefix, then check IPv4 against `127/8, 10/8, 172.16/12, 192.168/16, 169.254/16`
  - IPv6: `::1`, `fe80::/10`, `fc00::/7`
  - anything else, including malformed input, → `false`
- `isAllowedHost(hostHeader, { hostname })`: strip the port and brackets. Allow IPv4/IPv6 literals, `localhost`, `os.hostname()` and `<hostname>.local` (case-insensitive). A missing Host header → false.
- `withLanGuard(handler, { getRemoteAddress = req => req.socket.remoteAddress })` → returns 403 with a plain "Forbidden: LAN access only" if either check fails. The rejected IP is logged (in memory) for the desktop UI's diagnostics.
- `securityHeaders(res)` on every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Cross-Origin-Resource-Policy: same-origin`, and for HTML the CSP from `lan-only-privacy.md`. Never set CORS headers.

### No outbound traffic
- No dependency may phone home (`guard-bash.cjs` hook + `security-check` skill).
- `session.defaultSession.webRequest.onBeforeRequest`: in the desktop renderer, cancel any request that isn't `file:`, `devtools:` or `http://localhost|127.0.0.1|<lan-ip>`. This is a safety net in case a dependency tries.
- No `autoUpdater`, no crash reporter upload (`crashReporter` not started).

### Firewall guidance
On the first Start, the Windows Defender Firewall prompt appears. The app shows a one-time tip before Start: "When Windows asks, allow access on **Private networks** only." Optional: detect whether the active network profile is *Public* (PowerShell `Get-NetConnectionProfile`) and warn that phones may not connect.

## Steps
- [x] `isPrivateIp` + table test (≥ 25 cases including `::ffff:8.8.8.8` ✗, `172.32.0.1` ✗, `172.31.255.255` ✓, `fe80::1%12` ✓, `""` ✗)
- [x] `isAllowedHost` + tests (`192.168.1.5:3000` ✓, `[fe80::1]:3000` ✓, `MYPC.local` ✓, `evil.com` ✗, `192.168.1.5.nip.io` ✗)
- [x] `withLanGuard` + integration test with an injected public IP → 403
- [x] `securityHeaders` applied to every response by `withLanGuard` (`router.js` doesn't exist until plan 03; it inherits the headers by being wrapped)
- [x] `onBeforeRequest` outbound block in main (`src/main/outbound-guard.js`), plus `spellcheck: false` because Electron fetches dictionaries from a CDN
- [x] Firewall tip in the UI (Windows only, dismissible, `firewallTipDismissed` in settings)
- [ ] Optional: warn when the Windows network profile is *Public*. Not done; needs a Windows box to test.

**Handed to plan 03:** keep the `onReject` entries in a small in-memory list for diagnostics, and wrap the router with `withLanGuard`.

## Acceptance criteria
- A request with a spoofed public remote address (in tests) gets 403
- `curl -H "Host: attacker.com" http://127.0.0.1:3000/` gets 403
- Running the app with a network monitor (e.g. Resource Monitor → Network, or Wireshark) shows **no** outbound connections except LAN replies
- `security-check` skill shows all PASS
