import { describe, expect, it } from 'vitest';
import { BASE_PARAMS, DEEP_PARAMS, TRANSITION_MS, interpolateParams, smoothstep } from '../../src/core/presets';

describe('presets', () => {
  it('completes in exactly 2.0 seconds and clamps', () => {
    expect(TRANSITION_MS).toBe(2000);
    expect(smoothstep(2)).toBe(1);
    expect(smoothstep(-1)).toBe(0);
    expect(interpolateParams(BASE_PARAMS, DEEP_PARAMS, 2)).toEqual(DEEP_PARAMS);
  });

  it('interpolates monotonically without overshooting', () => {
    let previous = BASE_PARAMS.weights.voronoi;
    for (let i = 0; i <= 20; i++) {
      const value = interpolateParams(BASE_PARAMS, DEEP_PARAMS, i / 20).weights.voronoi;
      expect(value).toBeGreaterThanOrEqual(previous);
      expect(value).toBeLessThanOrEqual(DEEP_PARAMS.weights.voronoi);
      previous = value;
    }
  });

  it('interpolates only weight/scale/offset/color fields', () => {
    const mid = interpolateParams(BASE_PARAMS, DEEP_PARAMS, 0.5);
    expect(Object.keys(mid).sort()).toEqual(['offset', 'palette', 'scale', 'weights']);
    expect(mid.palette[1][0]).toBeGreaterThan(BASE_PARAMS.palette[1][0]);
  });
});
