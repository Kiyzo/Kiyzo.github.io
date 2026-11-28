import { expect, test } from '@playwright/test';

const ready = async (page: import('@playwright/test').Page) => {
  await page.goto('/');
  await page.waitForFunction(() => typeof (window as any).__signal === 'object');
  await page.waitForTimeout(600);
};

test('WebGL context loss and restore leaves no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await ready(page);
  const before = await page.evaluate(() => (window as any).__signal.renderer());
  expect(before).not.toBe('css');

  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#signal-canvas')!;
    const gl = canvas.getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_lose_context');
    (window as any).__loseExt = ext;
    ext?.loseContext();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => (window as any).__loseExt?.restoreContext());
  await page.waitForTimeout(900);

  const after = await page.evaluate(() => ({
    renderer: (window as any).__signal.renderer(),
    fps: (window as any).__signal.fps(),
  }));
  expect(after.renderer).toBe('webgl2');
  expect(after.fps).toBeGreaterThan(20);
  expect(errors).toEqual([]);
});

test('CSS fallback keeps all content readable without WebGL', async ({ browser }) => {
  const context = await browser.newContext();
  await context.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: any[]) {
      if (kind === 'webgl' || kind === 'webgl2' || kind === 'experimental-webgl') return null;
      return (original as any).call(this, kind, ...args);
    };
  });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/no-webgl/);
  await expect(page.getByRole('heading', { name: 'KIYZO // SIGNAL' })).toBeVisible();
  await expect(page.locator('#signal-canvas')).toBeAttached();
  await context.close();
});

test('60 seconds of animation grows heap by less than 10 MB', async ({ browser }) => {
  test.setTimeout(100_000);
  const context = await browser.newContext();
  await context.addInitScript(() => undefined);
  const page = await context.newPage();
  await page.goto('/');
  await page.waitForFunction(() => typeof (window as any).__signal === 'object');
  const read = () => page.evaluate(() => (performance as any).memory?.usedJSHeapSize ?? null);
  await page.waitForTimeout(2000);
  const first = await read();
  expect(first).not.toBeNull();
  await page.waitForTimeout(60_000);
  const last = await read();
  expect(last).not.toBeNull();
  const deltaMb = ((last ?? 0) - (first ?? 0)) / 1024 / 1024;
  console.log(`heap delta over 60s: ${deltaMb.toFixed(2)} MB (first ${(first ?? 0) / 1048576 | 0} MB)`);
  expect(deltaMb).toBeLessThan(10);
  await context.close();
});
