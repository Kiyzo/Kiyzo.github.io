import { describe, expect, it } from 'vitest';
import { BURST_COOLDOWN_MS, BURST_DURATION_MS, canBurst, envelope } from '../../src/core/burst';

describe('burst safety', () => {
  it('is at most 0.35 s and has a single peak', () => {
    expect(BURST_DURATION_MS).toBeLessThanOrEqual(350);
    expect(envelope(150, 0)).toBeCloseTo(1);
    expect(envelope(300, 0)).toBe(0);
    expect(envelope(-1, 0)).toBe(0);
  });

  it('cannot repeat more often than once per 2 s', () => {
    expect(BURST_COOLDOWN_MS).toBe(2000);
    expect(canBurst(1000, 0, false)).toBe(false);
    expect(canBurst(2000, 0, false)).toBe(true);
    expect(canBurst(3000, 1000, false)).toBe(true);
  });

  it('is fully disabled by reduced motion', () => {
    expect(canBurst(99999, 0, true)).toBe(false);
  });
});
