import { expect, test } from '@playwright/test';

const call = (page: import('@playwright/test').Page, name: string) =>
  page.evaluate((key) => (window as any).__signal[key](), name);
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

async function press(page: import('@playwright/test').Page, keys: string[]) {
  for (const key of keys) await page.keyboard.press(key);
}

test('no AudioContext before an explicit gesture', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as any).__signal);
  expect(await call(page, 'audioContexts')).toBe(0);
  await expect(page.locator('#btn-audio')).toHaveText('AUDIO: OFF ▸ включить');

  await page.locator('#btn-audio').click();
  expect(await call(page, 'audioContexts')).toBe(1);
  await expect(page.locator('#btn-audio')).toHaveText('AUDIO: ON ▸ выключить');

  await page.reload();
  await page.waitForFunction(() => !!(window as any).__signal);
  expect(await call(page, 'audioContexts')).toBe(0);
  await expect(page.locator('#btn-audio')).toHaveText('AUDIO: READY — нажми');
});

test('Konami opens DEEP SIGNAL and persists the achievement', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await press(page, KONAMI);
  await expect(page.locator('#deep-signal')).toBeVisible();
  await expect(page.locator('#deep-signal-data')).toContainText('D20: 20');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('kiyzo.signal.v1') ?? '{}'));
  expect(saved.codesFound).toContain('KONAMI');
  expect(saved.achievements).toContain('30 LIVES');
});

test('six overlay codes are recognised', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  const sequences: Array<[string[], string]> = [
    [KONAMI, 'KONAMI'],
    [['r', 'e', 'w', 'i', 'n', 'd'], 'REWIND'],
    [['c', 'a', 't'], 'CAT'],
    [['f', 'o', 'r', 'g', 'e'], 'FORGE'],
    [['s', 'l', 'e', 'e', 'p'], 'SLEEP'],
    [['c', 'o', 'f', 'f', 'e', 'e'], 'COFFEE'],
  ];
  for (const [keys, name] of sequences) {
    await press(page, keys);
    expect(await call(page, 'codesFound')).toContain(name);
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('#secret-overlay')?.setAttribute('hidden', '');
      document.querySelector<HTMLElement>('#deep-signal')?.setAttribute('hidden', '');
    });
  }
});

test('DOTA and MANUAL codes navigate to their pages', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await press(page, ['d', 'o', 't', 'a']);
  await page.waitForURL('**/dota/');
  await expect(page.locator('#launch-button')).toHaveAttribute('href', 'steam://rungameid/570');

  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await press(page, ['m', 'a', 'n', 'u', 'a', 'l']);
  await page.waitForURL('**/manual/');
  await expect(page.getByRole('heading', { name: 'SERVICE MANUAL' })).toBeVisible();
});

test('typing in an input does not trigger codes', async ({ page }) => {
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await page.locator('#signal-range').focus();
  for (const key of ['c', 'a', 't']) await page.keyboard.press(key);
  expect(await call(page, 'codesFound')).not.toContain('CAT');
});

test('long tap on the LED panel opens the D-pad on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/#signal');
  await page.waitForFunction(() => !!(window as any).__signal);
  await expect(page.locator('#dpad')).toBeHidden();
  await page.locator('#led-panel').dispatchEvent('pointerdown', { pointerType: 'touch', button: 0 });
  await page.waitForTimeout(650);
  await expect(page.locator('#dpad')).toBeVisible();
  for (const token of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']) {
    await page.locator(`#dpad button[data-token="${token}"]`).click();
  }
  expect(await call(page, 'codesFound')).toContain('KONAMI');
});
