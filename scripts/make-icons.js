'use strict';

// Draws all icons with no dependencies:
//   assets/tray-idle.png|ico     grey folder              (tray, server stopped; plan 07)
//   assets/tray-running.png|ico  yellow folder + green dot (tray, server running; plan 07)
//   assets/icon.ico              app icon 16–256 px       (exe, Start menu, installer; plan 13)
//   assets/icon.png              app icon 512 px          (window icon on Linux; plan 13)
//   assets/favicon.ico           16/32/48 px              (browser page; plan 13)
// .ico files hold PNG entries (Windows picks the right size for the DPI).
// Run: node scripts/make-icons.js

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'assets');
const SIZES = [16, 24, 32, 48];
const SS = 4; // supersampling for smooth edges

const COLORS = {
  idleFolder: [138, 145, 155],
  idleTab: [110, 117, 127],
  runFolder: [234, 179, 38],
  runTab: [200, 145, 20],
  dot: [47, 179, 106],
  ring: [255, 255, 255],
};

// Shapes in a 0..1 unit square.
const inRoundRect = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
const inCircle = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;

/** Colour of the topmost shape at (x, y), or null for transparent. */
function shade(x, y, running) {
  if (running) {
    if (inCircle(x, y, 0.76, 0.76, 0.2)) return COLORS.dot;
    if (inCircle(x, y, 0.76, 0.76, 0.27)) return COLORS.ring;
  }
  if (inRoundRect(x, y, 0.06, 0.3, 0.94, 0.86, 0.08)) return running ? COLORS.runFolder : COLORS.idleFolder;
  if (inRoundRect(x, y, 0.06, 0.16, 0.46, 0.4, 0.06)) return running ? COLORS.runTab : COLORS.idleTab;
  return null;
}

function render(size, running) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = shade((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size, running);
          if (c) {
            r += c[0];
            g += c[1];
            b += c[2];
            a++;
          }
        }
      }
      const i = (py * size + px) * 4;
      if (a) {
        rgba[i] = Math.round(r / a);
        rgba[i + 1] = Math.round(g / a);
        rgba[i + 2] = Math.round(b / a);
        rgba[i + 3] = Math.round((a / (SS * SS)) * 255);
      }
    }
  }
  return rgba;
}

function png(size, rgba) {
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(Buffer.concat([Buffer.from(type), data])) >>> 0);
    return Buffer.concat([len, Buffer.from(type), data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const rows = [];
  for (let y = 0; y < size; y++) rows.push(Buffer.from([0]), rgba.subarray(y * size * 4, (y + 1) * size * 4));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** ICO container with PNG-compressed entries (supported since Windows Vista). */
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, data }) => {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, running] of [
  ['tray-idle', false],
  ['tray-running', true],
]) {
  const images = SIZES.map((size) => ({ size, data: png(size, render(size, running)) }));
  fs.writeFileSync(path.join(OUT, `${name}.ico`), ico(images));
  fs.writeFileSync(path.join(OUT, `${name}.png`), images.find((i) => i.size === 32).data);
  console.log(`assets/${name}.ico (${SIZES.join('/')} px) + ${name}.png (32 px)`);
}

// App icon and favicon: the "running" design at full size.
const APP_SIZES = [16, 24, 32, 48, 64, 128, 256];
const appImages = APP_SIZES.map((size) => ({ size, data: png(size, render(size, true)) }));
fs.writeFileSync(path.join(OUT, 'icon.ico'), ico(appImages));
fs.writeFileSync(path.join(OUT, 'icon.png'), png(512, render(512, true)));
fs.writeFileSync(path.join(OUT, 'favicon.ico'), ico(appImages.filter((i) => [16, 32, 48].includes(i.size))));
console.log(`assets/icon.ico (${APP_SIZES.join('/')} px) + icon.png (512 px) + favicon.ico (16/32/48 px)`);
