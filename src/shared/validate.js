'use strict';

// Settings validation shared by main (CommonJS) and the sandboxed renderer (<script>, sets
// window.validate). Main always re-validates: the renderer check is only for instant feedback.
(function (exports) {
  // Same as constants.js PORT_MIN/PORT_MAX; repeated because the renderer can't require().
  const PORT_MIN = 1024;
  const PORT_MAX = 65535;
  const PORT_ERROR = `Enter a whole number from ${PORT_MIN} to ${PORT_MAX}.`;

  /**
   * Whole number 1024–65535. Digit-only strings are accepted, since <input type="number"> gives strings.
   * @param {unknown} input
   * @returns {{ ok: true, value: number } | { ok: false, error: string }}
   */
  function validatePort(input) {
    let n = input;
    if (typeof input === 'string') n = /^\s*\d+\s*$/.test(input) ? Number(input) : NaN;
    if (typeof n !== 'number' || !Number.isInteger(n) || n < PORT_MIN || n > PORT_MAX) {
      return { ok: false, error: PORT_ERROR };
    }
    return { ok: true, value: n };
  }

  /** @returns {{ ok: true, value: boolean } | { ok: false, error: string }} */
  function validateBoolean(input) {
    return typeof input === 'boolean'
      ? { ok: true, value: input }
      : { ok: false, error: 'Expected on or off.' };
  }

  const STATS_KEYS = ['showDevices', 'showSpeed', 'showUptime'];

  /** Partial { showDevices, showSpeed, showUptime } of booleans (plan 06). */
  function validateStats(input) {
    if (input === null || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, error: 'Invalid stats settings.' };
    }
    const value = {};
    for (const key of Object.keys(input)) {
      if (!STATS_KEYS.includes(key)) return { ok: false, error: `Unknown setting: stats.${key}` };
      const r = validateBoolean(input[key]);
      if (!r.ok) return r;
      value[key] = r.value;
    }
    return { ok: true, value };
  }

  // Same as i18n.js LANGUAGES (plan 14).
  const LANGUAGES = ['vi', 'en'];

  function validateLanguage(input) {
    return LANGUAGES.includes(input) ? { ok: true, value: input } : { ok: false, error: 'Unknown language.' };
  }

  // One validator per setting the UI may change.
  const VALIDATORS = {
    port: validatePort,
    allowUpload: validateBoolean,
    stats: validateStats,
    language: validateLanguage,
    introSeen: validateBoolean,
  };

  /**
   * @param {unknown} patch  e.g. { port: '8080' }
   * @returns {{ ok: true, value: object } | { ok: false, error: string }}
   */
  function validateSettingsPatch(patch) {
    if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) {
      return { ok: false, error: 'Invalid settings.' };
    }
    const value = {};
    for (const key of Object.keys(patch)) {
      if (!Object.hasOwn(VALIDATORS, key)) return { ok: false, error: `Unknown setting: ${key}` };
      const r = VALIDATORS[key](patch[key]);
      if (!r.ok) return r;
      value[key] = r.value;
    }
    return { ok: true, value };
  }

  exports.validatePort = validatePort;
  exports.validateSettingsPatch = validateSettingsPatch;
})(typeof module === 'object' ? module.exports : (globalThis.validate = {}));
