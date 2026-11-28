import { describe, expect, it } from 'vitest';
import { appendSample, peakInfo } from '../../src/core/dota-history';

describe('dota history', () => {
  const now = Date.UTC(2026, 10, 28);

  it('keeps only the last 24 hours', () => {
    const history = appendSample([], now - 25 * 3_600_000, 1, now);
    expect(appendSample(history, now, 5, now)).toEqual([{ t: now, n: 5 }]);
  });

  it('reports the measured peak and the number of points', () => {
    const history = appendSample([{ t: now - 1000, n: 12 }], now, 748814, now);
    expect(peakInfo(history)).toEqual({ peak: 748814, samples: 2 });
  });

  it('has no invented peak when there are no samples', () => {
    expect(peakInfo([])).toEqual({ peak: null, samples: 0 });
  });
});
