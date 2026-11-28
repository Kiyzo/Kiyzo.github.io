import { describe, expect, it } from 'vitest';
import { withinMediaBudget } from '../../scripts/sync-media.mjs';

const item = (bytes: number) => ({ bytes, local: '/media/x.webp', origin: 'https://phobiaforge.ru/x.webp', alt: 'x', sha256: '0', fetchedAt: '' });

describe('media budget', () => {
  it('accepts the synced snapshot', () => {
    expect(withinMediaBudget(Array.from({ length: 12 }, () => item(50 * 1024)))).toBe(true);
  });

  it('rejects more than 12 files', () => {
    expect(withinMediaBudget(Array.from({ length: 13 }, () => item(1000)))).toBe(false);
  });

  it('rejects files above 120 KiB and totals above 600 KiB', () => {
    expect(withinMediaBudget([item(121 * 1024)])).toBe(false);
    expect(withinMediaBudget(Array.from({ length: 7 }, () => item(90 * 1024)))).toBe(false);
  });
});
