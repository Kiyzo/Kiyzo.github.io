// 1200x630 OG image: orange console on black, no external assets or fonts.
import { deflateSync } from 'node:zlib';
import { mkdir, writeFile } from 'node:fs/promises';

const WIDTH = 1200;
const HEIGHT = 630;
const TARGET = new URL('../public/og.png', import.meta.url);
const pixels = Buffer.alloc(WIDTH * HEIGHT * 4);

function blend(x, y, r, g, b) {
  const index = (y * WIDTH + x) * 4;
  pixels[index] = r;
  pixels[index + 1] = g;
  pixels[index + 2] = b;
  pixels[index + 3] = 255;
}

function rect(x, y, width, height, color) {
  for (let py = y; py < y + height; py++) {
    for (let px = x; px < x + width; px++) {
      if (px >= 0 && px < WIDTH && py >= 0 && py < HEIGHT) blend(px, py, ...color);
    }
  }
}

function line(x0, y0, x1, y1, color, thickness = 4) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    rect(x, y, thickness, thickness, color);
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function main() {
  const black = [7, 8, 11];
  const amber = [255, 106, 0];
  const dim = [25, 30, 40];
  rect(0, 0, WIDTH, HEIGHT, black);
  rect(110, 165, 980, 300, dim);
  for (let x = 110; x < 1090; x += 4) {
    const t = (x - 110) / 980;
    const y = 315 + Math.sin(t * 32) * 46 * (0.35 + 0.65 * Math.abs(Math.sin(t * 5)));
    rect(x, Math.round(y), 4, 4, amber);
  }
  rect(110, 165, 980, 6, amber);
  rect(110, 459, 980, 6, amber);
  rect(110, 165, 6, 300, amber);
  rect(1084, 165, 6, 300, amber);
  line(260, 510, 940, 510, amber, 3);

  const raw = Buffer.alloc(HEIGHT * (WIDTH * 4 + 1));
  for (let y = 0; y < HEIGHT; y++) {
    const row = y * (WIDTH * 4 + 1);
    raw[row] = 0;
    pixels.copy(raw, row + 1, y * WIDTH * 4, (y + 1) * WIDTH * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return png;
}

await mkdir(new URL('./', TARGET), { recursive: true });
const png = main();
await writeFile(TARGET, png);
console.log(`[og-image] ${TARGET.pathname}: ${png.length} bytes`);
