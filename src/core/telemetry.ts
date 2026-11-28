import { z } from 'zod';
import type { Telemetry } from './types';

export const telemetrySchema = z.object({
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

export const STALE_HOURS = 48;

let cached: Telemetry | null = null;
let loadedAt = 0;

export function telemetry(): Telemetry | null {
  return cached;
}

export function telemetryAgeMin(now = Date.now()): number {
  if (!cached) return Infinity;
  return Math.max(0, Math.floor((now - Date.parse(cached.generatedAt)) / 60_000));
}

export function isStale(now = Date.now()): boolean {
  if (!cached) return true;
  return now - Date.parse(cached.generatedAt) > STALE_HOURS * 3_600_000;
}

export async function loadTelemetry(): Promise<Telemetry | null> {
  try {
    const version = import.meta.env.DEV ? String(Date.now()) : (import.meta.env.VITE_BUILD_ID ?? 'prod');
    const response = await fetch(`/data/telemetry.json?v=${version}`, { cache: 'no-store' });
    if (!response.ok) return null;
    const parsed = telemetrySchema.safeParse(await response.json());
    if (!parsed.success) return null;
    cached = parsed.data;
    loadedAt = Date.now();
    return cached;
  } catch {
    return null;
  }
}
