'use strict';

// Live stats for the bottom bar (plan 06): devices seen in the last 60 s, transfer speed,
// uptime. Pure: the clock is injectable so tests don't wait.

const { DEVICE_WINDOW_MS } = require('../../shared/constants');

const SPEED_WINDOW_S = 2; // average over the last 2 complete seconds, so the number doesn't jump

/** "::ffff:192.168.1.5" → "192.168.1.5", drop IPv6 zone ids, lower-case. */
function normalizeIp(ip) {
  return String(ip ?? '')
    .split('%')[0]
    .replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '')
    .toLowerCase();
}

/** @param {{ now?: () => number }} [opts] */
function createStats({ now = Date.now } = {}) {
  let startedAt = null;
  let lastSeen = new Map(); // ip → ms
  let buckets = new Map(); // whole second → { out, in }
  let totalOut = 0;
  let totalIn = 0;

  function prune(t) {
    for (const [ip, seen] of lastSeen) if (t - seen >= DEVICE_WINDOW_MS) lastSeen.delete(ip);
    const oldest = Math.floor(t / 1000) - SPEED_WINDOW_S;
    for (const sec of buckets.keys()) if (sec < oldest) buckets.delete(sec);
  }

  function recordRequest(ip) {
    if (startedAt === null) return;
    const t = now();
    lastSeen.set(normalizeIp(ip), t);
    if (lastSeen.size > 1000) prune(t); // keep memory bounded on busy networks
  }

  /** @param {number} n  @param {'out'|'in'} direction  out = sent to devices */
  function recordBytes(n, direction) {
    if (startedAt === null) return;
    const sec = Math.floor(now() / 1000);
    let b = buckets.get(sec);
    if (!b) buckets.set(sec, (b = { out: 0, in: 0 }));
    b[direction] += n;
    if (direction === 'out') totalOut += n;
    else totalIn += n;
  }

  function snapshot() {
    if (startedAt === null)
      return { devices: 0, speedOut: 0, speedIn: 0, uptimeMs: 0, totalOut: 0, totalIn: 0 };
    const t = now();
    prune(t);
    const current = Math.floor(t / 1000);
    let out = 0;
    let inn = 0;
    for (let sec = current - SPEED_WINDOW_S; sec < current; sec++) {
      const b = buckets.get(sec);
      if (b) {
        out += b.out;
        inn += b.in;
      }
    }
    return {
      devices: lastSeen.size,
      speedOut: out / SPEED_WINDOW_S,
      speedIn: inn / SPEED_WINDOW_S,
      uptimeMs: t - startedAt,
      totalOut,
      totalIn,
    };
  }

  /** Call when the server starts. */
  function reset() {
    startedAt = now();
    lastSeen = new Map();
    buckets = new Map();
    totalOut = 0;
    totalIn = 0;
  }

  /** Call when the server stops. */
  function stop() {
    startedAt = null;
    lastSeen = new Map();
    buckets = new Map();
  }

  return { recordRequest, recordBytes, snapshot, reset, stop, _trackedDevices: () => lastSeen.size };
}

module.exports = { createStats, normalizeIp };
