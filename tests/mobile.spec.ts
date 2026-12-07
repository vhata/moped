import { test, expect, openPaused, status, expectWorldFits, attachScreenshot } from './helpers';

test('mobile view stays within the viewport and exposes world, inspection and setup controls', async ({ page }, testInfo) => {
  await openPaused(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole('heading', { name: 'The living shore', exact: true })).toBeVisible();
  await expect(page.getByRole('complementary', { name: 'Ecosystem inspector' })).toBeHidden();
  await attachScreenshot(page, testInfo, 'living-shore-mobile');
  await page.getByRole('button', { name: 'Toggle creature inspector', exact: true }).click();
  await expect(page.getByRole('complementary', { name: 'Ecosystem inspector' })).toBeVisible();
  await page.getByRole('tab', { name: 'Population', exact: true }).click();
  await expect(page.locator('#population-chart')).toBeVisible();
  await page.getByRole('tab', { name: 'Organism', exact: true }).click();
  await page.getByRole('button', { name: 'Next creature', exact: true }).click();
  expect((await status(page)).selectedId).not.toBeNull();
  await attachScreenshot(page, testInfo, 'inspector-mobile');
  await page.getByRole('button', { name: 'Toggle creature inspector', exact: true }).click();
  await page.getByRole('button', { name: 'Environment controls', exact: true }).click();
  await expect(page.getByRole('slider', { name: 'Water level' })).toBeVisible();
  await page.getByRole('button', { name: 'Close environment controls', exact: true }).click();
  await page.getByRole('button', { name: 'New world', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Let there be life' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Close world setup', exact: true }).click();
});

test('fit world shows all terrain at a narrow aspect ratio', async ({ page }) => {
  await openPaused(page);
  await page.getByRole('button', { name: 'Fit world in view', exact: true }).click();
  await expectWorldFits(page);
});
