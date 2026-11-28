export type NoiseKind = 'random' | 'perlin' | 'voronoi';

export const AUTO_NOISE_MS = 3_000;
export const USER_HOLD_MS = 20_000;

const ORDER: NoiseKind[] = ['random', 'perlin', 'voronoi'];

export function dominantKind(weights: { random: number; perlin: number; voronoi: number }): NoiseKind {
  const entries: Array<[NoiseKind, number]> = [
    ['random', weights.random],
    ['perlin', weights.perlin],
    ['voronoi', weights.voronoi],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0]?.[0] ?? 'random';
}

export function nextKind(current: NoiseKind): NoiseKind {
  const index = ORDER.indexOf(current);
  return ORDER[(index + 1) % ORDER.length] ?? 'random';
}

export function isHeld(holdUntil: number, now: number): boolean {
  return now < holdUntil;
}
