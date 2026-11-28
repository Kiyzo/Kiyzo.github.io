import { expect, test } from '@playwright/test';

test('dota launcher shows the real telemetry number and measured peak', async ({ page, request }) => {
  const telemetry = await (await request.get('/data/telemetry.json')).json();
  const external: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith('http://127.0.0.1:5173')) external.push(url);
  });
  await page.goto('/dota/');
  const current = await page.locator('#current-players').textContent();
  expect(current).toContain(telemetry.dota.current.toLocaleString('ru-RU'));
  await expect(page.locator('#peak-label')).toContainText(String(telemetry.dota.samples));
  await expect(page.locator('#launch-button')).toHaveAttribute('href', 'steam://rungameid/570');
  expect(external).toEqual([]);
});

test('client shows fresh sync age and no external requests', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith('http://127.0.0.1:5173')) external.push(url);
  });
  await page.goto('/#log');
  await expect(page.locator('#led-sync')).toContainText('SYNC');
  await expect(page.locator('#telemetry-block')).toContainText('DOTA ОНЛАЙН');
  expect(external).toEqual([]);
});
