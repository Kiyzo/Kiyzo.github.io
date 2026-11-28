import { describe, expect, it } from 'vitest';
import { baseQuality, nextQuality } from '../../src/gfx/quality';

describe('quality ladder', () => {
  it('starts with 3 layers on desktop and 2 on mobile', () => {
    expect(baseQuality(false, 'auto').layers).toBe(3);
    expect(baseQuality(true, 'auto').layers).toBe(2);
    expect(baseQuality(true, 'low').layers).toBe(1);
  });

  it('drops a layer above 22ms, shrinks RT above 33ms, freezes above 50ms', () => {
    const start = baseQuality(false, 'auto');
    expect(nextQuality(start, 23, false, 'auto').layers).toBe(2);
    expect(nextQuality(start, 34, false, 'auto').rtScale).toBeCloseTo(0.5);
    const frozen = nextQuality(start, 51, false, 'auto');
    expect(frozen.staticFrame).toBe(true);
    expect(frozen.label).toBe('LOW');
  });

  it('never goes below one layer or an RT scale of 0.5', () => {
    let q = baseQuality(true, 'auto');
    for (let i = 0; i < 20; i++) q = nextQuality(q, 60, true, 'auto');
    expect(q.layers).toBe(1);
    expect(q.rtScale).toBe(0.5);
  });

  it('recovers slowly after 180 calm frames', () => {
    let q = nextQuality(baseQuality(false, 'auto'), 23, false, 'auto');
    expect(q.layers).toBe(2);
    for (let i = 0; i < 181; i++) q = nextQuality(q, 16, false, 'auto');
    expect(q.layers).toBe(3);
  });
});
