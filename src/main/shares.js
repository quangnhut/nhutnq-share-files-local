'use strict';

// Shared folders: { id, name, path }, persisted in settings.shares (plan 02).

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MAX_NAME_LENGTH = 100;

class ShareError extends Error {
  /**
   * @param {'INVALID' | 'NOT_FOUND' | 'NOT_A_FOLDER' | 'ALREADY_SHARED' | 'UNKNOWN_SHARE'} code
   * @param {string} message  user-facing
   */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** Folder basename, or the drive letter for a drive root (`D:\` → `D`). */
function defaultName(p, platform = process.platform) {
  const impl = platform === 'win32' ? path.win32 : path.posix;
  return impl.basename(p) || p.replace(/[:\\/]+/g, '') || 'Root';
}

function newId(taken) {
  let id;
  do {
    id = (BigInt('0x' + crypto.randomBytes(5).toString('hex')) % 36n ** 6n).toString(36).padStart(6, '0');
  } while (taken.has(id));
  return id;
}

/** `name`, or `name (2)`, `name (3)`… — first one not used by another share (case-insensitive). */
function uniqueName(name, others) {
  const used = new Set(others.map((s) => s.name.toLowerCase()));
  let candidate = name;
  for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${name} (${n})`;
  return candidate;
}

/**
 * @param {{ store: ReturnType<typeof import('./settings').createSettingsStore>, platform?: string }} deps
 */
function createShareManager({ store, platform = process.platform }) {
  const pathKey = (p) => (platform === 'win32' ? p.toLowerCase() : p);
  let cache = store.load().shares;

  function save(shares) {
    store.save({ ...store.load(), shares });
    cache = shares;
  }

  function find(shares, id) {
    const share = shares.find((s) => s.id === id);
    if (!share) throw new ShareError('UNKNOWN_SHARE', 'That folder is no longer shared.');
    return share;
  }

  /** Sync, cheap: used by the server on every request. */
  function getShares() {
    return cache;
  }

  /** Shares plus a `missing` flag for folders that are gone (unplugged drive, deleted). */
  async function listShares() {
    return Promise.all(
      cache.map(async (s) => {
        const stat = await fs.promises.stat(s.path).catch(() => null);
        return { ...s, missing: !stat || !stat.isDirectory() };
      })
    );
  }

  async function addShare(folder) {
    if (typeof folder !== 'string' || folder.trim() === '') {
      throw new ShareError('INVALID', 'No folder given.');
    }
    const abs = path.resolve(folder);
    const shares = store.load().shares;
    if (shares.some((s) => pathKey(s.path) === pathKey(abs))) {
      throw new ShareError('ALREADY_SHARED', 'Already shared.');
    }
    const stat = await fs.promises.stat(abs).catch(() => null);
    if (!stat) throw new ShareError('NOT_FOUND', 'Folder not found.');
    if (!stat.isDirectory()) throw new ShareError('NOT_A_FOLDER', 'Not a folder.');

    const share = {
      id: newId(new Set(shares.map((s) => s.id))),
      name: uniqueName(defaultName(abs, platform), shares),
      path: abs,
    };
    save([...shares, share]);
    return share;
  }

  /**
   * Add several folders (folder picker, drag & drop). Never throws for bad input:
   * each path either lands in `added` or in `skipped` with a code and a user-facing reason.
   * @param {unknown} folders
   */
  async function addMany(folders) {
    const added = [];
    const skipped = [];
    for (const f of Array.isArray(folders) ? folders : []) {
      try {
        added.push(await addShare(f));
      } catch (err) {
        if (!(err instanceof ShareError)) throw err;
        skipped.push({ path: String(f), code: err.code, reason: err.message });
      }
    }
    return { added, skipped };
  }

  async function renameShare(id, name) {
    const clean = typeof name === 'string' ? name.trim().slice(0, MAX_NAME_LENGTH) : '';
    if (!clean) throw new ShareError('INVALID', 'Name cannot be empty.');
    const shares = store.load().shares;
    const share = find(shares, id);
    const renamed = {
      ...share,
      name: uniqueName(
        clean,
        shares.filter((s) => s.id !== id)
      ),
    };
    save(shares.map((s) => (s.id === id ? renamed : s)));
    return renamed;
  }

  async function removeShare(id) {
    const shares = store.load().shares;
    find(shares, id);
    save(shares.filter((s) => s.id !== id));
  }

  return { getShares, listShares, addShare, addMany, renameShare, removeShare };
}

module.exports = { createShareManager, defaultName, ShareError };
