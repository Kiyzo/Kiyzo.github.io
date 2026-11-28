import { expect, test } from '@playwright/test';

const bridge = (page: import('@playwright/test').Page) => page.evaluate(() => (window as any).__signal);

test('zero key gives a clean, readable page', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await page.keyboard.press('0');
  const state = await bridge(page);
  expect(state.state.signal).toBe(100);
  await expect(page.getByRole('heading', { name: 'KIYZO // SIGNAL' })).toBeVisible();
  await expect(page.locator('#signal-range')).toHaveValue('100');
});

test('channel hotkeys, aria-live and deep links', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await page.keyboard.press('.');
  await expect(page.locator('#log')).toBeVisible();
  await expect(page.locator('#channel-announcer')).toContainText('КАНАЛ 01');
  await page.goto('/#missions');
  await expect(page.locator('#missions')).toBeVisible();
});

test('preset transition lasts two seconds without changing layer types', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await page.locator('#btn-preset').click();
  await page.waitForTimeout(1000);
  const mid = (await bridge(page)).state.weights;
  expect(mid.voronoi).toBeGreaterThan(0.5);
  expect(mid.voronoi).toBeLessThan(0.95);
  await page.waitForTimeout(1200);
  const end = (await bridge(page)).state.weights;
  expect(end.voronoi).toBeCloseTo(0.8, 5);
});

test('every noise control changes the visual state', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  const read = async () => (await bridge(page)).state;
  const before = await read();
  await page.locator('#btn-random').click();
  expect((await read()).weights.random).toBe(1);
  await page.locator('#btn-scale-up').click();
  expect((await read()).scale[0]).toBeGreaterThan(before.scale[0]);
  await page.locator('#btn-overlay-up').click();
  expect((await read()).overlay).toBeGreaterThan(before.overlay);
  await page.locator('#btn-perf').click();
  expect((await read()).perf).toBe('low');
});
