import { gzipSync } from 'node:zlib';
import { readFile, readdir, stat } from 'node:fs/promises';

const DIST = new URL('../dist/', import.meta.url);
const LIMITS = { js: 60, css: 12, font: 40, firstScreen: 200, media: 600 };

async function filesIn(directory) {
  const entries = await readdir(new URL(directory, DIST), { withFileTypes: true }).catch(() => []);
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory()) files.push(...(await filesIn(`${directory}${entry.name}/`)));
    else files.push(`${directory}${entry.name}`);
  }
  return files;
}

const kib = (bytes) => bytes / 1024;

async function main() {
  const assets = await filesIn('assets/');
  const js = assets.filter((file) => file.endsWith('.js'));
  const css = assets.filter((file) => file.endsWith('.css'));
  const fonts = await filesIn('fonts/');
  const media = await filesIn('media/');

  const gzipSize = async (file) => gzipSync(await readFile(new URL(file, DIST))).length;
  const jsBytes = (await Promise.all(js.map(gzipSize))).reduce((a, b) => a + b, 0);
  const cssBytes = (await Promise.all(css.map(gzipSize))).reduce((a, b) => a + b, 0);
  const fontBytes = Math.max(0, ...(await Promise.all(fonts.map(async (file) => (await stat(new URL(file, DIST))).size))));
  const htmlBytes = await gzipSize('index.html');
  const firstScreenBytes = htmlBytes + jsBytes + cssBytes + fontBytes;
  const mediaBytes = (await Promise.all(media.map(async (file) => (await stat(new URL(file, DIST))).size))).reduce((a, b) => a + b, 0);

  const results = [
    ['JS initial (gzip)', kib(jsBytes), LIMITS.js],
    ['CSS (gzip)', kib(cssBytes), LIMITS.css],
    ['Font (one file)', kib(fontBytes), LIMITS.font],
    ['First screen (no media)', kib(firstScreenBytes), LIMITS.firstScreen],
    ['Media total', kib(mediaBytes), LIMITS.media],
  ];
  let failed = false;
  for (const [name, value, limit] of results) {
    const ok = value <= limit;
    if (!ok) failed = true;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${value.toFixed(2)} KiB / ${limit} KiB`);
  }
  if (failed) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
