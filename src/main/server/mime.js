'use strict';

// Extension → Content-Type, icon kind, and whether ?inline=1 may show it in the browser.
// Inline is only for types that can't run script on our origin: never HTML, SVG, XML or JS.

const path = require('path');

const TEXT = 'text/plain; charset=utf-8';

/** ext: [content-type, kind, inline] */
const TYPES = {
  // images (SVG is attachment-only: it can carry script)
  jpg: ['image/jpeg', 'image', true],
  jpeg: ['image/jpeg', 'image', true],
  png: ['image/png', 'image', true],
  gif: ['image/gif', 'image', true],
  webp: ['image/webp', 'image', true],
  avif: ['image/avif', 'image', true],
  bmp: ['image/bmp', 'image', true],
  ico: ['image/x-icon', 'image', true],
  heic: ['image/heic', 'image', false],
  svg: ['image/svg+xml', 'image', false],
  // video
  mp4: ['video/mp4', 'video', true],
  m4v: ['video/mp4', 'video', true],
  webm: ['video/webm', 'video', true],
  mov: ['video/quicktime', 'video', true],
  mkv: ['video/x-matroska', 'video', true],
  ogv: ['video/ogg', 'video', true],
  avi: ['video/x-msvideo', 'video', false],
  wmv: ['video/x-ms-wmv', 'video', false],
  // audio
  mp3: ['audio/mpeg', 'audio', true],
  m4a: ['audio/mp4', 'audio', true],
  aac: ['audio/aac', 'audio', true],
  wav: ['audio/wav', 'audio', true],
  ogg: ['audio/ogg', 'audio', true],
  opus: ['audio/opus', 'audio', true],
  flac: ['audio/flac', 'audio', true],
  // documents
  pdf: ['application/pdf', 'doc', true],
  txt: [TEXT, 'doc', true],
  log: [TEXT, 'doc', true],
  md: [TEXT, 'doc', true],
  csv: [TEXT, 'doc', true],
  json: [TEXT, 'doc', true],
  srt: [TEXT, 'doc', true],
  vtt: ['text/vtt; charset=utf-8', 'doc', true],
  doc: ['application/msword', 'doc', false],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'doc', false],
  xls: ['application/vnd.ms-excel', 'doc', false],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'doc', false],
  ppt: ['application/vnd.ms-powerpoint', 'doc', false],
  pptx: ['application/vnd.openxmlformats-officedocument.presentationml.presentation', 'doc', false],
  epub: ['application/epub+zip', 'doc', false],
  html: ['text/html', 'doc', false],
  htm: ['text/html', 'doc', false],
  xml: ['application/xml', 'doc', false],
  // archives
  zip: ['application/zip', 'archive', false],
  rar: ['application/vnd.rar', 'archive', false],
  '7z': ['application/x-7z-compressed', 'archive', false],
  tar: ['application/x-tar', 'archive', false],
  gz: ['application/gzip', 'archive', false],
  iso: ['application/octet-stream', 'archive', false],
};

/**
 * @param {string} name  file name
 * @returns {{ type: string, kind: 'image'|'video'|'audio'|'doc'|'archive'|'other', inline: boolean }}
 */
function lookup(name) {
  const t = TYPES[path.extname(name).slice(1).toLowerCase()];
  return t
    ? { type: t[0], kind: t[1], inline: t[2] }
    : { type: 'application/octet-stream', kind: 'other', inline: false };
}

module.exports = { lookup };
