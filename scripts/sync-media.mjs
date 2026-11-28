// One-off, read-only media sync. Downloads only optimized WebP assets named by the studio pages.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';

const BASE = 'https://phobiaforge.ru';
const UA = 'kiyzo-signal-sync/1.0 (+https://kiyzo.github.io)';
const PAGES = [`${BASE}/projects/catty-oops`, `${BASE}/projects/sewerage`];
const MAX_FILES = 12;
const MAX_FILE_BYTES = 120 * 1024;
const MAX_TOTAL_BYTES = 600 * 1024;
const MEDIA_DIR = new URL('../public/media/', import.meta.url);
const MANIFEST = new URL('../data/media.manifest.json', import.meta.url);

export function withinMediaBudget(items) {
  const total = items.reduce((sum, item) => sum + item.bytes, 0);
  return items.length <= MAX_FILES && total <= MAX_TOTAL_BYTES && items.every((item) => item.bytes <= MAX_FILE_BYTES);
}

let lastRequest = 0;

async function politeGet(url) {
  const pause = 1000 - (Date.now() - lastRequest);
  if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
  lastRequest = Date.now();
  let failure;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'text/html,image/webp' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    } catch (error) {
      failure = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw failure;
}

async function main() {
  const robots = (await politeGet(`${BASE}/robots.txt`)).toString('utf8');
  const denied = robots.split(/\r?\n/).filter((line) => /^Disallow:/i.test(line)).map((line) => line.split(':')[1].trim());
  const allowed = (url) => !denied.some((path) => new URL(url).pathname.startsWith(path));

  const previous = await readFile(MANIFEST, 'utf8').then((raw) => JSON.parse(raw)).catch(() => ({ items: [] }));
  const byOrigin = new Map(previous.items.map((item) => [item.origin, item]));
  const items = [];
  let total = 0;

  for (const page of PAGES) {
    const project = page.endsWith('catty-oops') ? 'catty-oops' : 'sewerage';
    const html = (await politeGet(page)).toString('utf8');
    const found = new Set(
      [...html.matchAll(/(?:https?:\/\/phobiaforge\.ru)?(assets\/images\/projects\/[^"'\s)<>]+\.webp)/gi)].map((match) => match[1]),
    );
    const urls = [...found]
      .map((path) => `${BASE}/${path}`)
      .filter((url) => /\/optimized\/captures\/|\/banner\/post\.webp$/i.test(url) && allowed(url));

    for (const url of urls) {
      if (items.length >= MAX_FILES || total >= MAX_TOTAL_BYTES) break;
      const existing = byOrigin.get(url);
      const local = existing?.local ?? `/media/${project}/${basename(new URL(url).pathname, '.webp')}.webp`;
      const file = new URL(`../public${local}`, import.meta.url);
      let bytes;
      if (existing) {
        bytes = await readFile(file).catch(() => null);
        if (bytes && createHash('sha256').update(bytes).digest('hex') === existing.sha256) {
          items.push(existing);
          total += existing.bytes;
          continue;
        }
      }
      try {
        bytes = await politeGet(url);
      } catch (error) {
        console.warn(`[sync-media] skipped ${url}: ${error.message}`);
        continue;
      }
      if (bytes.length > MAX_FILE_BYTES || total + bytes.length > MAX_TOTAL_BYTES) {
        console.warn(`[sync-media] budget exceeded, skipped ${url}`);
        continue;
      }
      await mkdir(new URL('./', file), { recursive: true });
      await writeFile(file, bytes);
      const snippet = html.slice(Math.max(0, html.indexOf(basename(new URL(url).pathname)) - 400), html.indexOf(basename(new URL(url).pathname)) + 200);
      const alt = snippet.match(/alt=["']([^"']+)["']/)?.[1] ?? project;
      const item = {
        local,
        origin: url,
        alt,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        fetchedAt: new Date().toISOString(),
      };
      items.push(item);
      byOrigin.set(url, item);
      total += bytes.length;
      console.log(`[sync-media] ${local}: ${bytes.length} bytes`);
    }
  }

  await writeFile(MANIFEST, `${JSON.stringify({ items, totalBytes: total, fetchedAt: new Date().toISOString() }, null, 2)}\n`);
  console.log(`[sync-media] ${items.length} files, ${(total / 1024).toFixed(1)} KiB total`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error('[sync-media] fatal', error);
    process.exitCode = 1;
  });
}
