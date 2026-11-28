export interface Sample {
  t: number;
  n: number;
}

export const HISTORY_WINDOW_MS = 24 * 3_600_000;

export function appendSample(history: readonly Sample[], t: number, n: number, now = Date.now()): Sample[] {
  const cutoff = now - HISTORY_WINDOW_MS;
  return [...history.filter((sample) => sample.t >= cutoff), { t, n }];
}

export function peakInfo(history: readonly Sample[]): { peak: number | null; samples: number } {
  if (history.length === 0) return { peak: null, samples: 0 };
  return { peak: Math.max(...history.map((sample) => sample.n)), samples: history.length };
}
