import { describe, expect, it } from 'vitest';
import { AUTO_NOISE_MS, USER_HOLD_MS, dominantKind, isHeld, nextKind } from '../../src/core/noise-cycle';

describe('automatic noise cycle', () => {
  it('cycles random → perlin → voronoi → random', () => {
    expect(nextKind('random')).toBe('perlin');
    expect(nextKind('perlin')).toBe('voronoi');
    expect(nextKind('voronoi')).toBe('random');
  });

  it('finds the dominant layer', () => {
    expect(dominantKind({ random: 0.1, perlin: 0.8, voronoi: 0.1 })).toBe('perlin');
    expect(dominantKind({ random: 0.34, perlin: 0.33, voronoi: 0.33 })).toBe('random');
  });

  it('switches every 3 seconds but holds for 20 after a manual choice', () => {
    expect(AUTO_NOISE_MS).toBe(3000);
    expect(USER_HOLD_MS).toBe(20000);
    expect(isHeld(20_000, 19_999)).toBe(true);
    expect(isHeld(20_000, 20_000)).toBe(false);
  });
});
