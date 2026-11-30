'use strict';

// Draws all icons with no dependencies. The logo: a blue tile behind a white page with a folded
// corner, orange text lines and a "share" symbol (three linked nodes).
//   assets/tray-idle.png|ico     grey logo                  (tray, server stopped; plan 07)
//   assets/tray-running.png|ico  colour logo + green dot    (tray, server running; plan 07)
//   assets/icon.ico              app icon 16–256 px         (exe, Start menu, installer; plan 13)
//   assets/icon.png              app icon 512 px            (window icon on Linux; plan 13)
//   assets/favicon.ico           16/32/48 px                (browser page; plan 13)
//   assets/logo.png              256 px                     (README / docs)
// .ico files hold PNG entries (Windows picks the right size for the DPI).
// Run: node scripts/make-icons.js

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const OUT = path.join(__dirname, '..', 'assets');
const SIZES = [16, 24, 32, 48];
const SS = 4; // supersampling for smooth edges

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(Math.max(t, 0), 1)));

const C = {
  tileTop: [104, 182, 247],
  tileBottom: [43, 124, 220],
  tileEdge: [27, 88, 170],
  pageTop: [252, 252, 250],
  pageBottom: [229, 232, 237],
  pageEdge: [190, 196, 205],
  fold: [214, 219, 226],
  line: [245, 168, 58],
  link: [170, 178, 190],
  blue: [52, 132, 226],
  blueLight: [140, 196, 252],
  orange: [240, 156, 30],
  orangeLight: [255, 214, 120],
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
/** Distance from (x, y) to the segment a–b. */
function segDist(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0), 1);
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}
/** A ball lit from the upper left. */
function ball(x, y, cx, cy, r, base, light) {
  const d = Math.hypot(x - (cx - r * 0.35), y - (cy - r * 0.35)) / (r * 1.35);
  return mix(light, base, d);
}

// Page geometry (front sheet); the corner at top-right is folded over.
const PAGE = { x0: 0.07, y0: 0.17, x1: 0.69, y1: 0.93, r: 0.06, fold: 0.17 };

/**
 * Colour of the topmost shape at (x, y), or null for transparent.
 * `detail` false drops the text lines and enlarges the nodes, so 16–24 px icons stay readable.
 */
function logo(x, y, detail) {
  const P = PAGE;
  const fx = P.x1 - P.fold;
  const fy = P.y0 + P.fold;
  const inCorner = x >= fx && y <= fy;
  const aboveFold = inCorner && x - fx > y - P.y0; // the part of the corner that is folded away

  // Share symbol: two blue nodes and an orange one, linked.
  const n = detail
    ? { a: [0.5, 0.59, 0.085], b: [0.24, 0.71, 0.075], c: [0.47, 0.83, 0.075], w: 0.022 }
    : { a: [0.52, 0.42, 0.115], b: [0.22, 0.6, 0.105], c: [0.5, 0.79, 0.105], w: 0.035 };
  const onPage = inRoundRect(x, y, P.x0, P.y0, P.x1, P.y1, P.r) && !aboveFold;
  if (onPage || inCircle(x, y, ...n.a) || inCircle(x, y, ...n.b) || inCircle(x, y, ...n.c)) {
    if (inCircle(x, y, ...n.a)) return ball(x, y, ...n.a, C.orange, C.orangeLight);
    if (inCircle(x, y, ...n.b)) return ball(x, y, ...n.b, C.blue, C.blueLight);
    if (inCircle(x, y, ...n.c)) return ball(x, y, ...n.c, C.blue, C.blueLight);
    if (segDist(x, y, n.b[0], n.b[1], n.a[0], n.a[1]) < n.w) return C.link;
    if (segDist(x, y, n.b[0], n.b[1], n.c[0], n.c[1]) < n.w) return C.link;
    if (detail) {
      for (const [ly, lx1] of [
        [0.29, 0.5],
        [0.39, 0.6],
        [0.49, 0.4],
      ]) {
        if (inRoundRect(x, y, 0.14, ly - 0.028, lx1, ly + 0.028, 0.028)) return C.line;
      }
    }
    if (inCorner && !aboveFold) return C.fold; // the folded flap
    return mix(C.pageTop, C.pageBottom, (y - P.y0) / (P.y1 - P.y0));
  }
  // Page thickness, peeking out below and right of the sheet.
  if (inRoundRect(x, y, P.x0 + 0.015, P.y0 + 0.02, P.x1 + 0.015, P.y1 + 0.025, P.r) && !aboveFold) {
    return C.pageEdge;
  }
  // Blue tile behind, with a darker edge for depth.
  if (inRoundRect(x, y, 0.22, 0.05, 0.9, 0.86, 0.13)) return mix(C.tileTop, C.tileBottom, (y - 0.05) / 0.81);
  if (inRoundRect(x, y, 0.235, 0.07, 0.93, 0.9, 0.13)) return C.tileEdge;
  return null;
}

const grey = (c) => {
  const l = Math.round(0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]);
  return [l, l, l];
};

/** @param {'app' | 'idle' | 'running'} variant */
function shade(x, y, size, variant) {
  if (variant === 'running') {
    if (inCircle(x, y, 0.8, 0.8, 0.17)) return C.dot;
    if (inCircle(x, y, 0.8, 0.8, 0.23)) return C.ring;
  }
  const c = logo(x, y, size > 24);
  return c && variant === 'idle' ? grey(c) : c;
}

function render(size, variant) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0,
        g = 0,
        b = 0,
        a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = shade((px + (sx + 0.5) / SS) / size, (py + (sy + 0.5) / SS) / size, size, variant);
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
for (const variant of ['idle', 'running']) {
  const name = `tray-${variant}`;
  const images = SIZES.map((size) => ({ size, data: png(size, render(size, variant)) }));
  fs.writeFileSync(path.join(OUT, `${name}.ico`), ico(images));
  fs.writeFileSync(path.join(OUT, `${name}.png`), images.find((i) => i.size === 32).data);
  console.log(`assets/${name}.ico (${SIZES.join('/')} px) + ${name}.png (32 px)`);
}

// App icon, favicon and a logo for docs: the colour logo, no status dot.
const APP_SIZES = [16, 24, 32, 48, 64, 128, 256];
const appImages = APP_SIZES.map((size) => ({ size, data: png(size, render(size, 'app')) }));
fs.writeFileSync(path.join(OUT, 'icon.ico'), ico(appImages));
fs.writeFileSync(path.join(OUT, 'icon.png'), png(512, render(512, 'app')));
fs.writeFileSync(path.join(OUT, 'favicon.ico'), ico(appImages.filter((i) => [16, 32, 48].includes(i.size))));
fs.writeFileSync(path.join(OUT, 'logo.png'), appImages.find((i) => i.size === 256).data);
console.log(`assets/icon.ico (${APP_SIZES.join('/')} px) + icon.png (512 px) + favicon.ico (16/32/48 px) + logo.png (256 px)`);
