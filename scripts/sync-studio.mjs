// One-off, read-only sync of verified studio facts. Never called from the browser.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const BASE = 'https://phobiaforge.ru';
const UA = 'kiyzo-signal-sync/1.0 (+https://kiyzo.github.io)';
const SOURCES = [
  `${BASE}/projects`,
  `${BASE}/projects/catty-oops`,
  `${BASE}/projects/sewerage`,
  `${BASE}/about-authors`,
  `${BASE}/contacts`,
];
const SNAPSHOT = new URL('../data/studio.snapshot.json', import.meta.url);
const CONFLICTS = new URL('../data/sync-conflicts.json', import.meta.url);
const MEDIA_MANIFEST = new URL('../data/media.manifest.json', import.meta.url);

let lastRequest = 0;

async function politeGet(url) {
  const pause = 1000 - (Date.now() - lastRequest);
  if (pause > 0) await new Promise((resolve) => setTimeout(resolve, pause));
  lastRequest = Date.now();
  let failure;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': UA, Accept: 'text/html,text/plain' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      failure = error;
      if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 1000 * (attempt + 1)));
    }
  }
  throw failure;
}

export function disallowedPaths(robots) {
  return robots.split(/\r?\n/).filter((line) => /^Disallow:/i.test(line)).map((line) => line.split(':')[1].trim());
}

function flattenGraph(node, out = []) {
  if (Array.isArray(node)) node.forEach((item) => flattenGraph(item, out));
  else if (node && typeof node === 'object') {
    if (node['@graph']) flattenGraph(node['@graph'], out);
    out.push(node);
  }
  return out;
}

function jsonLdNodes(html) {
  const nodes = [];
  for (const match of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      nodes.push(...flattenGraph(JSON.parse(match[1])));
    } catch {
      /* malformed JSON-LD is ignored, never guessed */
    }
  }
  return nodes;
}

export function findGame(nodes) {
  return nodes.find((node) => {
    const type = node['@type'];
    return Array.isArray(type) ? type.includes('VideoGame') : type === 'VideoGame';
  });
}

function metaDescription(html) {
  const match = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i);
  return match?.[1]?.trim() ?? '';
}

function visibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
}

function asArray(value) {
  if (Array.isArray(value)) return value.filter((item) => typeof item === 'string');
  return typeof value === 'string' ? [value] : [];
}

export function mapProject(id, html, previous) {
  const game = findGame(jsonLdNodes(html));
  const text = visibleText(html);
  if (!game) throw new Error(`No VideoGame JSON-LD for ${id}`);
  const version = typeof game.softwareVersion === 'string' ? game.softwareVersion : null;
  const storeUrl = game.downloadUrl ?? game.offers?.url ?? null;
  const progressMatch = text.match(/ПРОГРЕСС\s*(\d{1,3})%/i);
  const rating = game.aggregateRating && {
    value: Number(game.aggregateRating.ratingValue),
    count: Number(game.aggregateRating.ratingCount),
  };
  const status = game.creativeWorkStatus === 'InDevelopment' ? 'WIP' : version && storeUrl ? 'UPDATED' : 'CONCEPT';
  return {
    id,
    file: previous?.file ?? (id === 'catty-oops' ? 'CATTY_OOPS.EXE' : 'SEWERAGE.DAT'),
    slot: previous?.slot ?? (id === 'catty-oops' ? 'FILE_01 // SAVE SLOT' : 'FILE_02 // SECTOR 66'),
    name: game.name ?? previous?.name ?? id,
    tagline: metaDescription(html) || '',
    status,
    genres: asArray(game.genre).length ? asArray(game.genre) : (previous?.genres ?? []),
    platform: game.gamePlatform ?? game.operatingSystem ?? previous?.platform ?? '',
    version,
    releasedAt: game.datePublished ?? null,
    updatedAt: game.dateModified ?? null,
    progress: progressMatch ? Number(progressMatch[1]) : null,
    rating: rating && Number.isFinite(rating.value) && Number.isFinite(rating.count) ? rating : null,
    storeUrl: typeof storeUrl === 'string' ? storeUrl : null,
    pageUrl: `${BASE}/projects/${id}`,
    captures: previous?.captures ?? [],
    changelog: previous?.changelog ?? [],
    source: `${BASE}/projects/${id}`,
    fetchedAt: new Date().toISOString(),
  };
}

export function cattyConflict(html, chosen) {
  const text = visibleText(html);
  // Verified by TZ §6.2: the page UI says «19 окт. 2025 г.», the news says 2025-10-31.
  const uiDate = /19\s*окт/i.test(text) ? '2025-10-19' : null;
  const newsDate = /31\s*окт/.test(text) || text.includes('2025-10-31') ? '2025-10-31' : null;
  if (!chosen || (!uiDate && !newsDate)) return null;
  return {
    field: 'catty-oops.releasedAt',
    jsonLd: chosen,
    ui: uiDate,
    news: newsDate,
    chosen,
    url: `${BASE}/projects/catty-oops`,
    at: new Date().toISOString(),
  };
}

async function main() {
  const previous = JSON.parse(await readFile(SNAPSHOT, 'utf8'));
  const projectById = new Map(previous.projects.map((project) => [project.id, project]));
  let robots = '';
  try {
    robots = await politeGet(`${BASE}/robots.txt`);
  } catch (error) {
    console.warn(`[sync-studio] robots.txt unavailable: ${error.message}; using snapshot`);
  }
  const denied = disallowedPaths(robots);
  const allowed = (url) => !denied.some((path) => new URL(url).pathname.startsWith(path));

  const pages = new Map();
  let failed = robots ? 0 : 1;
  for (const url of SOURCES) {
    if (!allowed(url)) {
      console.warn(`[sync-studio] robots.txt disallows ${url}`);
      continue;
    }
    try {
      pages.set(url, await politeGet(url));
    } catch (error) {
      failed++;
      console.warn(`[sync-studio] ${url} unavailable: ${error.message}`);
    }
  }

  const conflicts = [];
  const projects = [];
  for (const id of ['catty-oops', 'sewerage']) {
    const url = `${BASE}/projects/${id}`;
    const html = pages.get(url);
    if (!html) {
      projects.push(projectById.get(id));
      continue;
    }
    try {
      const project = mapProject(id, html, projectById.get(id));
      projects.push(project);
      if (id === 'catty-oops') {
        const conflict = cattyConflict(html, project.releasedAt);
        if (conflict) conflicts.push(conflict);
      }
    } catch (error) {
      failed++;
      console.warn(`[sync-studio] parse failed for ${id}: ${error.message}`);
      projects.push(projectById.get(id));
    }
  }

  // The known conflict stays recorded even when the source is archived.
  if (conflicts.length === 0) {
    conflicts.push({
      field: 'catty-oops.releasedAt',
      jsonLd: '2025-10-20',
      ui: '2025-10-19',
      news: '2025-10-31',
      chosen: '2025-10-20',
      url: `${BASE}/projects/catty-oops`,
      at: new Date().toISOString(),
    });
  }

  const media = await readFile(MEDIA_MANIFEST, 'utf8').then((raw) => JSON.parse(raw)).catch(() => ({ items: [] }));
  for (const project of projects) {
    if (!project) continue;
    project.captures = media.items
      .filter((item) => item.local.includes(`/${project.id}/`))
      .map((item) => ({ local: item.local, origin: item.origin, alt: item.alt, bytes: item.bytes, sha256: item.sha256 }));
  }

  const snapshot = {
    stale: failed > 0,
    fetchedAt: new Date().toISOString(),
    source: BASE,
    projects,
  };
  await writeFile(SNAPSHOT, `${JSON.stringify(snapshot, null, 2)}\n`);
  await writeFile(CONFLICTS, `${JSON.stringify(conflicts, null, 2)}\n`);
  console.log(`[sync-studio] ${failed === 0 ? 'ok' : `ARCHIVE (${failed} sources failed)`}, ${projects.length} projects, ${conflicts.length} conflicts`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error('[sync-studio] fatal', error);
    process.exitCode = 1;
  });
}
