import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function drawIcon(size, { maskable = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4);
  const center = size / 2;
  const radius = size * (maskable ? 0.5 : 0.22);
  const safe = maskable ? 0.86 : 1;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      let r = 0xff, g = 0xff, b = 0xff, a = 0xff;
      const t = (x + y) / (2 * size);
      r = Math.round(58 + (122 - 58) * t);
      g = Math.round(123 + (92 - 123) * t);
      b = Math.round(255 + (255 - 255) * t);
      if (!maskable) {
        const dx = x - center, dy = y - center;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist > radius) {
          a = dist > radius + 2 ? 0 : Math.round(255 * (radius + 2 - dist) / 2);
        }
      }
      const dx = (x - center) / (size * 0.28 * safe);
      const dy = (y - center) / (size * 0.28 * safe);
      const star = Math.abs(dx) + Math.abs(dy) < 1;
      const inner = Math.abs(dx) + Math.abs(dy) < 0.42;
      if (star) {
        r = inner ? 122 : 255;
        g = inner ? 92 : 255;
        b = 255;
      }
      rgba[idx] = r; rgba[idx + 1] = g; rgba[idx + 2] = b; rgba[idx + 3] = a;
    }
  }
  return encodePng(size, size, rgba);
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', drawIcon(192));
writeFileSync('public/icons/icon-512.png', drawIcon(512));
writeFileSync('public/icons/maskable-512.png', drawIcon(512, { maskable: true }));
console.log('Иконки сгенерированы: 192, 512, maskable-512');
