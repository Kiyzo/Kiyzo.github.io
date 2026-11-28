import { describe, expect, it } from 'vitest';
import { isStale, telemetrySchema } from '../../src/core/telemetry';

const valid = {
  generatedAt: new Date().toISOString(),
  buildId: 'abc1234',
  account: { created: '2019-03-11T22:24:56Z', repos: 4, followers: 2 },
  repos: [{ name: 'noise-texture', createdAt: '2026-11-24T17:31:25Z', latestTag: 'v1', assets: 1, url: 'https://github.com/Kiyzo/noise-texture', source: 'https://api.github.com/repos/Kiyzo/noise-texture/releases/latest' }],
  dota: { current: 854715, peakMeasured: 854715, samples: 1 },
};

describe('telemetry', () => {
  it('accepts the real payload shape including the v1 tag', () => {
    expect(telemetrySchema.safeParse(valid).success).toBe(true);
  });

  it('rejects invented or malformed numbers', () => {
    expect(telemetrySchema.safeParse({ ...valid, dota: { ...valid.dota, current: 'random' } }).success).toBe(false);
    expect(telemetrySchema.safeParse({ ...valid, repos: [] }).success).toBe(true);
  });

  it('treats missing telemetry as stale', () => {
    expect(isStale()).toBe(true);
  });
});
