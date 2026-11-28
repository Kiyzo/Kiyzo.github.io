import { expect, test } from '@playwright/test';

const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

test('achievements are visible on the console and on the manual page', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await page.locator('#btn-achievements').click();
  await expect(page.locator('#achievements-overlay')).toBeVisible();
  await expect(page.locator('#achievements-list .achievement')).toHaveCount(8);
  await expect(page.locator('#achievements-progress')).toContainText('0 / 8');
  await expect(page.locator('#achievements-list .achievement.is-found')).toHaveCount(0);

  for (const key of KONAMI) await page.keyboard.press(key);
  await expect(page.locator('#toast')).toContainText('АЧИВКА: 30 LIVES');
  await page.locator('#achievements-close').click();
  await page.locator('#btn-achievements').click();
  await expect(page.locator('#achievements-list .achievement.is-found')).toHaveCount(1);
  await expect(page.locator('#achievements-progress')).toContainText('1 / 8');

  await page.goto('/manual/');
  await expect(page.locator('#achievements-list .achievement')).toHaveCount(8);
  await expect(page.locator('#achievements-list .achievement.is-found')).toHaveCount(1);
});

test('noise switches every 3s and pauses 20s after a manual choice', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  const weights = () => page.evaluate(() => (window as any).__signal.state.weights);
  const dominant = (w: { random: number; perlin: number; voronoi: number }) =>
    (Object.entries(w) as Array<[string, number]>).sort((a, b) => b[1] - a[1])[0]?.[0];

  const first = dominant(await weights());
  await page.waitForTimeout(3300);
  expect(dominant(await weights())).not.toBe(first);

  await page.locator('#btn-random').click();
  expect(dominant(await weights())).toBe('random');
  await page.waitForTimeout(4000);
  expect(dominant(await weights())).toBe('random');

  await page.waitForTimeout(18000);
  expect(dominant(await weights())).not.toBe('random');
});
