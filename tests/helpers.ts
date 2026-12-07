import { test as base, expect, type Page, type TestInfo } from '@playwright/test';
import type { World } from '../src/sim';

interface Status { paused: boolean; speed: number; tool: string; selectedId: number | null; goal: string; goalCompleted: boolean; interventionCount: number; camera: { x: number; y: number; zoom: number } }
declare global {
  interface Window {
    __moped: {
      snapshot: () => World;
      status: () => Status;
      screenPosition: (id: number) => { x: number; y: number } | null;
    };
  }
}

export const test = base.extend<{ clientErrors: string[] }>({
  clientErrors: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    await use(errors);
    expect(errors, 'No browser errors or unhandled rejections').toEqual([]);
  }, { auto: true }],
});
export { expect };
export const snapshot = (page: Page) => page.evaluate(() => window.__moped.snapshot());
export const status = (page: Page) => page.evaluate(() => window.__moped.status());
export async function openPaused(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pause simulation', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Resume simulation', exact: true })).toBeVisible();
}
export async function fitBounds(page: Page) {
  return page.evaluate(() => {
    const w = window.__moped.snapshot();
    const a = w.organisms[0], b = w.organisms.find(o => Math.abs(o.x - a.x) > 100)!;
    const pa = window.__moped.screenPosition(a.id)!, pb = window.__moped.screenPosition(b.id)!;
    const scale = (pa.x - pb.x) / (a.x - b.x);
    const rect = document.querySelector('canvas')!.getBoundingClientRect();
    const left = pa.x - a.x * scale, top = pa.y - a.y * scale;
    return { left, top, right: left + w.width * scale, bottom: top + w.height * scale, width: rect.width, height: rect.height };
  });
}
export async function expectWorldFits(page: Page) {
  const b = await fitBounds(page);
  expect(b.left).toBeGreaterThanOrEqual(-1); expect(b.top).toBeGreaterThanOrEqual(-1);
  expect(b.right).toBeLessThanOrEqual(b.width + 1); expect(b.bottom).toBeLessThanOrEqual(b.height + 1);
}

export async function attachScreenshot(page: Page, testInfo: TestInfo, name: string) {
  const path = testInfo.outputPath(`${name}.png`);
  await page.screenshot({ path });
  await testInfo.attach(name, { path, contentType: 'image/png' });
}
