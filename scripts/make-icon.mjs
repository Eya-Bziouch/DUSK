// Draws the app icon, a sun setting behind the horizon, and writes build/icon.ico. Run it after changing the design.
import { Buffer } from 'node:buffer';
import { writeFileSync } from 'node:fs';
import { deflateSync, crc32 } from 'node:zlib';

const PLUM = [0x46, 0x3a, 0x5d];
const GOLD = [0xf5, 0xe2, 0xab];
const MAUVE = [0xc9, 0xa9, 0xcf];

/** Inside a rounded rectangle, in a 1 by 1 square. */
const box = (x, y, left, top, right, bottom, r) => {
  const dx = Math.max(left + r - x, x - right + r, 0);
  const dy = Math.max(top + r - y, y - bottom + r, 0);
  return x >= left && x <= right && y >= top && y <= bottom && dx * dx + dy * dy <= r * r;
};

function colorAt(x, y) {
  if (!box(x, y, 0.02, 0.02, 0.98, 0.98, 0.22)) return null;
  if (y < 0.56 && Math.hypot(x - 0.5, y - 0.56) < 0.27) return GOLD;
  if (box(x, y, 0.17, 0.62, 0.83, 0.695, 0.0375)) return MAUVE;
  if (box(x, y, 0.3, 0.755, 0.7, 0.83, 0.0375)) return MAUVE;
  return PLUM;
}

const SAMPLES = 8;
function pixels(size) {
  const rows = [];
  for (let py = 0; py < size; py++) {
    const row = [0];
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      let covered = 0;
      for (let i = 0; i < SAMPLES * SAMPLES; i++) {
        const c = colorAt((px + ((i % SAMPLES) + 0.5) / SAMPLES) / size, (py + (Math.floor(i / SAMPLES) + 0.5) / SAMPLES) / size);
        if (!c) continue;
        covered++;
        c.forEach((v, k) => (sum[k] += v));
      }
      row.push(...sum.map((v) => (covered ? Math.round(v / covered) : 0)), Math.round((covered / SAMPLES ** 2) * 255));
    }
    rows.push(Buffer.from(row));
  }
  return Buffer.concat(rows);
}

function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 6, 0, 0, 0], 8);
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([signature, chunk('IHDR', head), chunk('IDAT', deflateSync(pixels(size), { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const images = [16, 20, 24, 32, 40, 48, 64, 128, 256].map((size) => ({ size, data: png(size) }));
const header = Buffer.alloc(6 + 16 * images.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = header.length;
images.forEach(({ size, data }, i) => {
  const at = 6 + 16 * i;
  header.set([size % 256, size % 256, 0, 0, 1, 0, 32, 0], at);
  header.writeUInt32LE(data.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += data.length;
});
writeFileSync('build/icon.ico', Buffer.concat([header, ...images.map((i) => i.data)]));
if (process.argv[2]) writeFileSync(process.argv[2], images.at(-1).data);
