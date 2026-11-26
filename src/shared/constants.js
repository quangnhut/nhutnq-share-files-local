'use strict';

module.exports = Object.freeze({
  APP_NAME: 'nhutnqShareFiles',
  APP_ID: 'com.nhutnq.sharefiles',
  DEFAULT_PORT: 3000,
  PORT_FALLBACK_COUNT: 20, // 3000..3019
  PORT_MIN: 1024,
  PORT_MAX: 65535,
  MAX_UPLOAD_BYTES: 5000 * 1024 * 1024, // 5000 MB per file
  DEVICE_WINDOW_MS: 60_000,
});
