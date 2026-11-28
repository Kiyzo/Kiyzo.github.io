import { expect, test } from '@playwright/test';

test('studio channel shows exactly two verified projects', async ({ page }) => {
  await page.goto('/#missions');
  await expect(page.locator('#projects-list .card')).toHaveCount(2);
  await expect(page.locator('#projects-list h3').first()).toHaveText('Catty Oops');
  await expect(page.locator('#projects-list h3').last()).toHaveText('Sewerage');
  await expect(page.locator('#projects-list')).not.toContainText('Abyss of Reason');
  await expect(page.locator('#projects-list')).toContainText('4.5/5 · 2 оценки');
  await expect(page.locator('#projects-list')).toContainText('2025-10-20');
});

test('media is local, lazy and lightweight', async ({ page }) => {
  await page.goto('/#missions');
  const images = page.locator('#missions img');
  const count = await images.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    const image = images.nth(i);
    await expect(image).toHaveAttribute('loading', 'lazy');
    await expect(image).toHaveAttribute('decoding', 'async');
    expect(await image.getAttribute('src')).toMatch(/^\/media\//);
    expect(Number(await image.getAttribute('width'))).toBeGreaterThan(0);
  }
});

test('history facts carry source links', async ({ page }) => {
  await page.goto('/#log');
  await expect(page.locator('#history-list li')).toHaveCount(3);
  const links = page.locator('#history-list li a');
  expect(await links.count()).toBe(3);
  for (let i = 0; i < await links.count(); i++) {
    expect(await links.nth(i).getAttribute('href')).toMatch(/^https:\/\//);
  }
});

test('channel hotkeys announce the change', async ({ page }) => {
  await page.goto('/#signal');
  await page.keyboard.press('.');
  await expect(page.locator('#channel-announcer')).toContainText('КАНАЛ 01');
  await page.keyboard.press(',');
  await expect(page.locator('#channel-announcer')).toContainText('КАНАЛ 00');
});
