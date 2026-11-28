import { expect, test } from '@playwright/test';

test('channels use real paths and browser back/forward', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#signal')).toBeVisible();

  await page.keyboard.press('.');
  await expect(page).toHaveURL(/\/log\/$/);
  await expect(page.locator('#log')).toBeVisible();

  await page.keyboard.press('.');
  await expect(page).toHaveURL(/\/missions\/$/);
  await expect(page.locator('#missions')).toBeVisible();

  await page.locator('#btn-back').click();
  await expect(page).toHaveURL(/\/log\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('#signal')).toBeVisible();

  await page.goForward();
  await expect(page.locator('#log')).toBeVisible();
});

test('every channel path loads directly and legacy hashes still work', async ({ page }) => {
  for (const id of ['signal', 'log', 'missions', 'tools', 'comms']) {
    await page.goto(`/${id}/`);
    await expect(page.locator(`#${id}`)).toBeVisible();
  }
  await page.goto('/#missions');
  await expect(page.locator('#missions')).toBeVisible();
});
