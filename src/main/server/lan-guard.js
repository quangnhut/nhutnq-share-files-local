'use strict';

// LAN-only guard for the file server. See .claude/rules/lan-only-privacy.md.
// No Electron imports: this module runs under plain `node --test`.

const net = require('net');
const os = require('os');

const LOCAL_RANGES = new net.BlockList();
LOCAL_RANGES.addSubnet('127.0.0.0', 8, 'ipv4');
LOCAL_RANGES.addSubnet('10.0.0.0', 8, 'ipv4');
LOCAL_RANGES.addSubnet('172.16.0.0', 12, 'ipv4');
LOCAL_RANGES.addSubnet('192.168.0.0', 16, 'ipv4');
LOCAL_RANGES.addSubnet('169.254.0.0', 16, 'ipv4');
LOCAL_RANGES.addAddress('::1', 'ipv6');
LOCAL_RANGES.addSubnet('fe80::', 10, 'ipv6');
LOCAL_RANGES.addSubnet('fc00::', 7, 'ipv6');

const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'";

/**
 * True if `ip` is loopback, private (RFC 1918 / ULA) or link-local.
 * IPv4-mapped IPv6 (`::ffff:192.168.1.5`) is checked against the IPv4 ranges by BlockList.
 * @param {unknown} ip
 */
function isPrivateIp(ip) {
  if (typeof ip !== 'string') return false;
  const addr = ip.split('%')[0]; // drop IPv6 zone id, e.g. fe80::1%12
  if (net.isIPv4(addr)) return LOCAL_RANGES.check(addr, 'ipv4');
  if (net.isIPv6(addr)) return LOCAL_RANGES.check(addr, 'ipv6');
  return false;
}

/**
 * DNS-rebinding defence: the Host header must be an IP literal, localhost, or this PC's name.
 * @param {unknown} host  raw Host header, e.g. "192.168.1.5:3000" or "[fe80::1]:3000"
 * @param {{ hostname?: string }} [opts]
 */
function isAllowedHost(host, { hostname = os.hostname() } = {}) {
  if (typeof host !== 'string' || host === '') return false;

  let name;
  const bracketed = /^\[([^\]]+)\](?::(\d+))?$/.exec(host);
  if (bracketed) {
    return net.isIPv6(bracketed[1]);
  } else {
    const m = /^([^:]+)(?::(\d+))?$/.exec(host);
    if (!m) return false; // unbracketed IPv6 or junk port
    name = m[1].toLowerCase();
  }

  if (net.isIPv4(name)) return true;
  const pc = hostname.toLowerCase();
  return name === 'localhost' || name === pc || name === `${pc}.local`;
}

/** Headers sent on every response. Never sets CORS headers. */
function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Content-Security-Policy', CSP);
}

/**
 * Wrap a request handler so only LAN clients with a sane Host header reach it.
 * @param {(req: import('http').IncomingMessage, res: import('http').ServerResponse) => void} handler
 * @param {{
 *   getRemoteAddress?: (req: import('http').IncomingMessage) => string | undefined,
 *   hostname?: string,
 *   onReject?: (info: { ip: string | undefined, host: string | undefined, reason: 'remote-address' | 'host-header', at: number }) => void,
 * }} [opts]
 */
function withLanGuard(handler, opts = {}) {
  const { getRemoteAddress = (req) => req.socket.remoteAddress, hostname, onReject = () => {} } = opts;

  return function lanGuarded(req, res) {
    securityHeaders(res);
    const ip = getRemoteAddress(req);
    const host = req.headers.host;

    let reason = null;
    if (!isPrivateIp(ip)) reason = 'remote-address';
    else if (!isAllowedHost(host, { hostname })) reason = 'host-header';

    if (reason) {
      onReject({ ip, host, reason, at: Date.now() });
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8', Connection: 'close' });
      res.end('Forbidden: LAN access only\n');
      return;
    }
    handler(req, res);
  };
}

module.exports = { isPrivateIp, isAllowedHost, securityHeaders, withLanGuard, CSP };
