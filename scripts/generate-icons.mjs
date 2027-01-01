// Generates crisp, valid SpendWise PWA PNG icons (192x192, 512x512, 180x180)
// using pure Node.js zlib — zero native dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (~c) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function roundedRectSDF(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function renderIconPNG(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const stroke = size * 0.068;
  const halfStroke = stroke / 2;

  // Rupee glyph normalized coordinates (0..128)
  const s = size / 128;
  const topY = 44 * s;
  const midY = 56 * s;
  const leftX = 42 * s;
  const rightX = 86 * s;
  const botX = 76 * s;
  const botY = 90 * s;
  const bowlCenterY = 56 * s;
  const bowlRadius = 12 * s;
  const bowlLeftX = 64 * s;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: None

    for (let x = 0; x < size; x++) {
      // Soft vertical emerald gradient
      const t = y / size;
      let r = Math.round(16 * (1 - t) + 5 * t);
      let g = Math.round(185 * (1 - t) + 150 * t);
      let b = Math.round(129 * (1 - t) + 105 * t);
      let a = 255;

      // Subtle inner rounded square highlight
      const innerD = roundedRectSDF(x + 0.5, y + 0.5, size / 2, size / 2, size * 0.36, size * 0.36, size * 0.17);
      if (innerD < 0) {
        r = Math.round(r * 0.88 + 255 * 0.12);
        g = Math.round(g * 0.88 + 255 * 0.12);
        b = Math.round(b * 0.88 + 255 * 0.12);
      }

      // Compute min distance to Rupee stroke segments
      const px = x + 0.5;
      const py = y + 0.5;
      let d = Math.min(
        distToSegment(px, py, leftX, topY, rightX, topY),
        distToSegment(px, py, leftX, midY, rightX, midY),
        distToSegment(px, py, leftX, 68 * s, bowlLeftX, 68 * s),
        distToSegment(px, py, 48 * s, 68 * s, botX, botY)
      );

      // Right arc of the Rupee bowl
      const adx = px - bowlLeftX;
      const ady = py - bowlCenterY;
      if (adx >= 0) {
        const arcDist = Math.abs(Math.hypot(adx, ady) - bowlRadius);
        d = Math.min(d, arcDist);
      }

      // Antialiased white stroke blend
      const alpha = Math.max(0, Math.min(1, halfStroke + 0.7 - d));
      if (alpha > 0) {
        r = Math.round(r * (1 - alpha) + 255 * alpha);
        g = Math.round(g * (1 - alpha) + 255 * alpha);
        b = Math.round(b * (1 - alpha) + 255 * alpha);
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.resolve('public');
fs.mkdirSync(outDir, { recursive: true });
for (const [name, size] of [
  ['pwa-192x192.png', 192],
  ['pwa-512x512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  fs.writeFileSync(path.join(outDir, name), renderIconPNG(size));
  console.log(`Generated ${name} (${size}x${size})`);
}
