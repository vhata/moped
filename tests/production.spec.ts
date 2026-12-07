import { test, expect } from './helpers';

test('production build runs without the development evidence interface', async ({ page }) => {
  const outbound: string[] = [];
  page.on('request', request => { if (!request.url().startsWith('http://127.0.0.1:5175/') && !request.url().startsWith('data:')) outbound.push(request.url()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The living shore', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pause simulation', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resume simulation', exact: true })).toBeVisible();
  expect(await page.evaluate(() => typeof window.__moped)).toBe('undefined');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('World saved');
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('restored and paused');
  await page.getByRole('button', { name: 'Open field guide', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Small lives. Real inheritance.' })).toBeVisible();
  expect(outbound).toEqual([]);
});
