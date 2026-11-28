// Generate one static HTML entry per channel so every channel has a real path.
// The channel markup stays in index.html; route files are copies kept in sync
// by npm's predev/prebuild hooks.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const ROOT = new URL('../', import.meta.url);
const ROUTES = ['signal', 'log', 'missions', 'tools', 'comms'];
const source = await readFile(new URL('index.html', ROOT), 'utf8');

for (const route of ROUTES) {
  const dir = new URL(`${route}/`, ROOT);
  await mkdir(dir, { recursive: true });
  const page = source.replace(
    '<link rel="canonical" href="https://kiyzo.github.io/">',
    `<link rel="canonical" href="https://kiyzo.github.io/${route}/">`,
  );
  await writeFile(new URL('index.html', dir), page);
  console.log(`[gen-routes] /${route}/`);
}
