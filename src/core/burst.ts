export const BURST_DURATION_MS = 300;
export const BURST_COOLDOWN_MS = 2_000;

export function canBurst(now: number, lastBurst: number, reduced: boolean): boolean {
  if (reduced) return false;
  return now - lastBurst >= BURST_COOLDOWN_MS;
}

/** One smooth peak per burst, zero outside the 300 ms window. */
export function envelope(now: number, startedAt: number): number {
  const t = (now - startedAt) / BURST_DURATION_MS;
  if (t < 0 || t >= 1) return 0;
  return Math.sin(Math.PI * t);
}
