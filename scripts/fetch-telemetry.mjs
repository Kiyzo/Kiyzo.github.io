// Server-side/CI telemetry. The browser never talks to GitHub or Steam.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';

const TOKEN = process.env.GITHUB_TOKEN ?? '';
const HEADERS = {
  'User-Agent': 'kiyzo-signal',
  Accept: 'application/vnd.github+json',
  ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
};
const HISTORY_MS = 24 * 3_600_000;
const TELEMETRY = new URL('../public/data/telemetry.json', import.meta.url);
const HISTORY = new URL('../data/dota-history.json', import.meta.url);

const schema = z.object({
  generatedAt: z.string(),
  buildId: z.string(),
  account: z.object({ created: z.string(), repos: z.number(), followers: z.number() }),
  repos: z.array(z.object({
    name: z.string(),
    createdAt: z.string(),
    latestTag: z.string().nullable(),
    assets: z.number(),
    url: z.string(),
    source: z.string(),
  })),
  dota: z.object({ current: z.number().nullable(), peakMeasured: z.number().nullable(), samples: z.number() }),
});

async function get(url, json = true) {
  const response = await fetch(url, {
    headers: HEADERS,
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return json ? response.json() : response.text();
}

function buildId() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch {
    return 'local';
  }
}

async function main() {
  const user = await get('https://api.github.com/users/Kiyzo');
  const repos = await get('https://api.github.com/users/Kiyzo/repos?per_page=100');
  const facts = [];
  for (const name of ['noise-texture', 'orm-packer']) {
    const release = await get(`https://api.github.com/repos/Kiyzo/${name}/releases/latest`).catch(() => null);
    facts.push({
      name,
      createdAt: repos.find((repo) => repo.name === name)?.created_at ?? user.created_at,
      latestTag: release?.tag_name ?? null,
      assets: Array.isArray(release?.assets) ? release.assets.length : 0,
      url: `https://github.com/Kiyzo/${name}`,
      source: `https://api.github.com/repos/Kiyzo/${name}/releases/latest`,
    });
  }

  let current = null;
  try {
    const steam = await get('https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=570', false);
    const parsed = JSON.parse(steam);
    const players = parsed?.response?.player_count;
    if (typeof players === 'number') current = players;
  } catch (error) {
    console.warn(`[telemetry] Steam unavailable: ${error.message}`);
  }

  const now = Date.now();
  const previous = await readFile(HISTORY, 'utf8').then((raw) => JSON.parse(raw)).catch(() => ({ samples: [] }));
  const samples = (previous.samples ?? []).filter((sample) => now - sample.t <= HISTORY_MS);
  if (current !== null) samples.push({ t: now, n: current });
  const peakMeasured = samples.length ? Math.max(...samples.map((sample) => sample.n)) : null;

  const telemetry = schema.parse({
    generatedAt: new Date(now).toISOString(),
    buildId: buildId(),
    account: {
      created: user.created_at,
      repos: user.public_repos,
      followers: user.followers,
    },
    repos: facts,
    dota: { current, peakMeasured, samples: samples.length },
  });

  await mkdir(new URL('./', TELEMETRY), { recursive: true });
  await writeFile(TELEMETRY, `${JSON.stringify(telemetry, null, 2)}\n`);
  await writeFile(HISTORY, `${JSON.stringify({ samples }, null, 2)}\n`);
  console.log(`[telemetry] ok: ${telemetry.account.repos} repos, dota ${current ?? 'unknown'}, ${samples.length} samples, build ${telemetry.buildId}`);
}

main().catch((error) => {
  console.error('[telemetry] fatal', error);
  process.exitCode = 1;
});
