export type Palette = [[number, number, number], [number, number, number], [number, number, number]];

export interface NoiseParams {
  weights: { random: number; perlin: number; voronoi: number };
  scale: [number, number, number];
  offset: [number, number];
  palette: Palette;
}

export const TRANSITION_MS = 2_000;

export const BASE_PARAMS: NoiseParams = {
  weights: { random: 0.34, perlin: 0.33, voronoi: 0.33 },
  scale: [1, 1, 1],
  offset: [0, 0],
  palette: [[0.027, 0.031, 0.043], [0.10, 0.12, 0.17], [1, 0.416, 0]],
};

export const DEEP_PARAMS: NoiseParams = {
  weights: { random: 0.08, perlin: 0.12, voronoi: 0.80 },
  scale: [1.8, 0.6, 1.35],
  offset: [0.22, -0.14],
  palette: [[0.02, 0.028, 0.05], [0.13, 0.09, 0.16], [1, 0.55, 0.12]],
};

export function smoothstep(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Only weight/scale/offset/color change; layer types are never part of the transition. */
export function interpolateParams(from: NoiseParams, to: NoiseParams, t: number): NoiseParams {
  if (t <= 0) return structuredClone(from);
  if (t >= 1) return structuredClone(to);
  const k = smoothstep(t);
  return {
    weights: {
      random: lerp(from.weights.random, to.weights.random, k),
      perlin: lerp(from.weights.perlin, to.weights.perlin, k),
      voronoi: lerp(from.weights.voronoi, to.weights.voronoi, k),
    },
    scale: [
      lerp(from.scale[0] ?? 1, to.scale[0] ?? 1, k),
      lerp(from.scale[1] ?? 1, to.scale[1] ?? 1, k),
      lerp(from.scale[2] ?? 1, to.scale[2] ?? 1, k),
    ],
    offset: [lerp(from.offset[0] ?? 0, to.offset[0] ?? 0, k), lerp(from.offset[1] ?? 0, to.offset[1] ?? 0, k)],
    palette: [
      [lerp(from.palette[0][0], to.palette[0][0], k), lerp(from.palette[0][1], to.palette[0][1], k), lerp(from.palette[0][2], to.palette[0][2], k)],
      [lerp(from.palette[1][0], to.palette[1][0], k), lerp(from.palette[1][1], to.palette[1][1], k), lerp(from.palette[1][2], to.palette[1][2], k)],
      [lerp(from.palette[2][0], to.palette[2][0], k), lerp(from.palette[2][1], to.palette[2][1], k), lerp(from.palette[2][2], to.palette[2][2], k)],
    ],
  };
}
