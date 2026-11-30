'use strict';

const fs = require('fs');
const path = require('path');
const { DEFAULT_PORT } = require('../shared/constants');
const { DEFAULT_LANGUAGE, normalizeLanguage } = require('../shared/i18n');

const FILE_NAME = 'settings.json';

const DEFAULTS = Object.freeze({
  version: 1,
  port: DEFAULT_PORT,
  shares: [],
  stats: { showDevices: true, showSpeed: true, showUptime: true },
  allowUpload: false, // off until the user turns it on in Settings
  firewallTipDismissed: false,
  trayHintShown: false,
  language: DEFAULT_LANGUAGE, // 'vi' | 'en' (plan 14)
  introSeen: false, // the intro dialog opens by itself until the user closes it once
});

function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

/** Deep-merge `saved` over `defaults`. Only keys known in defaults are kept, with matching types. */
function mergeDefaults(defaults, saved) {
  const out = {};
  for (const [key, def] of Object.entries(defaults)) {
    const val = isPlainObject(saved) ? saved[key] : undefined;
    if (isPlainObject(def)) out[key] = mergeDefaults(def, val);
    else if (Array.isArray(def)) out[key] = Array.isArray(val) ? val : structuredClone(def);
    else out[key] = typeof val === typeof def ? val : def;
  }
  return out;
}

/**
 * Settings stored as JSON in `dir` (in the app: app.getPath('userData')).
 * @param {string} dir
 */
function createSettingsStore(dir) {
  const file = path.join(dir, FILE_NAME);

  /** @returns {typeof DEFAULTS} */
  function load() {
    let raw;
    try {
      raw = fs.readFileSync(file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return structuredClone(DEFAULTS);
      throw err;
    }
    try {
      const s = mergeDefaults(DEFAULTS, JSON.parse(raw));
      s.language = normalizeLanguage(s.language);
      return s;
    } catch {
      // Corrupt file: keep a copy for the user, start from defaults.
      fs.renameSync(file, `${file}.corrupt-${Date.now()}`);
      return structuredClone(DEFAULTS);
    }
  }

  /** Atomic write: write a temp file, then rename over the old one. */
  function save(settings) {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(mergeDefaults(DEFAULTS, settings), null, 2));
    fs.renameSync(tmp, file);
  }

  return { file, load, save };
}

module.exports = { createSettingsStore, DEFAULTS };
