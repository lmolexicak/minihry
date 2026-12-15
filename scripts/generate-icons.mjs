import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function sdRoundedRect(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function sdFourPointStar(px, py, cx, cy, outerR, innerR) {
  const x = Math.abs(px - cx);
  const y = Math.abs(py - cy);
  const ux = Math.max(x, y);
  const uy = Math.min(x, y);
  // Segment from (outerR, 0) to (innerR, innerR)
  const vx = innerR - outerR;
  const vy = innerR;
  const cross = (ux - outerR) * vy - uy * vx;
  const dist = sdSegment(ux, uy, outerR, 0, innerR, innerR);
  return cross > 0 ? -dist : dist;
}

function blend(dst, r, g, b, a) {
  const alpha = Math.max(0, Math.min(1, a));
  dst[0] = dst[0] * (1 - alpha) + r * alpha;
  dst[1] = dst[1] * (1 - alpha) + g * alpha;
  dst[2] = dst[2] * (1 - alpha) + b * alpha;
  dst[3] = 255;
}

function sampleIcon(u, v) {
  // Coordinates in 0..128 virtual space matching favicon.svg
  const px = u * 128;
  const py = v * 128;

  // Background fill (opaque warm linen for crisp maskable/iOS icons)
  const col = [0xf2, 0xe7, 0xd5, 255];

  // Outer warm wood border
  const dOuter = sdRoundedRect(px, py, 64, 64, 58, 58, 26);
  if (Math.abs(dOuter) < 2.8) {
    blend(col, 0xd5, 0xbe, 0xa0, 1);
  }

  // Inner paper card
  const dInner = sdRoundedRect(px, py, 64, 64, 49, 49, 21);
  if (dInner <= 0) {
    blend(col, 0xff, 0xfd, 0xf8, 1);
  } else if (dInner < 2.0) {
    blend(col, 0xe5, 0xd6, 0xbf, 1);
  }

  // Crosshair divider lines
  if (
    sdSegment(px, py, 64, 24, 64, 104) <= 1.35 ||
    sdSegment(px, py, 24, 64, 104, 64) <= 1.35
  ) {
    blend(col, 0xe2, 0xd3, 0xbc, 1);
  }

  // Top-left: Terracotta stone with cream dot
  const dCircle = Math.hypot(px - 43, py - 43);
  if (dCircle <= 13) {
    blend(col, 0xc9, 0x6b, 0x4b, 1);
    if (dCircle <= 5) {
      blend(col, 0xff, 0xfd, 0xf8, 1);
    }
  }

  // Top-right: Sage green X
  const dX1 = sdSegment(px, py, 75, 33, 95, 53);
  const dX2 = sdSegment(px, py, 95, 33, 75, 53);
  if (Math.min(dX1, dX2) <= 3.9) {
    blend(col, 0x5e, 0x85, 0x6b, 1);
  }

  // Bottom-left: Muted blue 2x2 Sudoku mini-grid
  const cells = [
    [36, 78, 0x5b, 0x7e, 0x9e],
    [50, 78, 0xa9, 0xc0, 0xd4],
    [36, 92, 0xa9, 0xc0, 0xd4],
    [50, 92, 0x5b, 0x7e, 0x9e]
  ];
  for (const [cx, cy, r, g, b] of cells) {
    if (sdRoundedRect(px, py, cx, cy, 5.1, 5.1, 2.4) <= 0) {
      blend(col, r, g, b, 1);
    }
  }

  // Bottom-right: Warm ochre 4-point star
  if (sdFourPointStar(px, py, 85, 85, 14, 4.3) <= 0) {
    blend(col, 0xd4, 0x9b, 0x38, 1);
  }

  return col;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4; // 4x4 supersampling for smooth anti-aliasing
  const invTotal = 1 / (samples * samples);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = (x + (sx + 0.5) / samples) / size;
          const v = (y + (sy + 0.5) / samples) / size;
          const c = sampleIcon(u, v);
          r += c[0];
          g += c[1];
          b += c[2];
        }
      }
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r * invTotal);
      rgba[idx + 1] = Math.round(g * invTotal);
      rgba[idx + 2] = Math.round(b * invTotal);
      rgba[idx + 3] = 255;
    }
  }
  return encodePng(size, size, rgba);
}

const outDir = resolve(rootDir, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

for (const size of [192, 512]) {
  const png = renderIcon(size);
  const outPath = resolve(outDir, `icon-${size}.png`);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
