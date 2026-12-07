import { test, expect, openPaused, snapshot, status, expectWorldFits, attachScreenshot } from './helpers';
import { createWorld, movementFor, terrainAt } from '../src/sim';

test('pause, fixed stepping, speed and keyboard controls govern actual simulation time', async ({ page }) => {
  await openPaused(page);
  const before = await snapshot(page);
  await page.waitForTimeout(180);
  expect(await snapshot(page)).toEqual(before);
  await page.getByRole('button', { name: 'Advance one second', exact: true }).click();
  expect((await snapshot(page)).tick).toBe(before.tick + 10);
  await page.getByRole('button', { name: '12 times speed', exact: true }).click();
  expect((await status(page)).speed).toBe(12);
  await page.getByRole('button', { name: 'Advance one second', exact: true }).click();
  expect((await snapshot(page)).tick).toBe(before.tick + 20);
  await page.locator('#world-canvas').focus();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await snapshot(page)).tick).toBeGreaterThan(before.tick + 25);
  await page.keyboard.press('Space');
  expect((await status(page)).paused).toBe(true);
  await page.keyboard.press('2'); expect((await status(page)).tool).toBe('food');
  await page.keyboard.press('Escape'); expect((await status(page)).tool).toBe('inspect');
  await page.keyboard.press('e'); await expect(page.getByRole('region', { name: 'Environment controls' })).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.getByRole('region', { name: 'Environment controls' })).toBeHidden();
});

test('world setup chooses a habitat, seed and observational goal', async ({ page }) => {
  await openPaused(page);
  await page.getByRole('button', { name: 'New world', exact: true }).click();
  await page.getByRole('button', { name: /The flooded world/ }).click();
  await page.getByRole('textbox', { name: /World seed/ }).fill('tidal-experiment');
  await page.getByLabel('Something to watch for').selectOption('swimmers');
  await page.getByRole('button', { name: 'Let there be life' }).click();
  await page.getByRole('button', { name: 'Pause simulation', exact: true }).click();
  const w = await snapshot(page);
  expect(w.seed).toBe('tidal-experiment'); expect(w.preset).toBe('wetland');
  expect(w.settings.seaLevel).toBe(.58); expect(w.births).toBe(0);
  expect((await status(page)).goal).toBe('swimmers');
  await expect(page.getByRole('heading', { name: 'The flooded world', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Population', exact: true }).click();
  await expect(page.locator('#goal-title')).toContainText('Life takes to water');
  await expect(page.locator('#population-chart')).toBeVisible();
});

test('creatures can be selected with the pointer or keyboard and followed', async ({ page }) => {
  await openPaused(page);
  const choice = await page.evaluate(() => {
    const w = window.__moped.snapshot();
    for (const o of w.organisms) {
      const p = window.__moped.screenPosition(o.id)!;
      if (p.x > 140 && p.x < 850 && p.y > 200 && p.y < 650) return { id: o.id, ...p };
    }
    throw new Error('No visible organism available for pointer selection.');
  });
  await page.locator('#world-canvas').click({ position: { x: choice.x, y: choice.y } });
  expect((await status(page)).selectedId).toBe(choice.id);
  await expect(page.locator('#specimen-id')).toContainText(String(choice.id).padStart(3, '0'));
  await page.getByRole('button', { name: 'Follow', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Following', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const selectedBefore = (await status(page)).selectedId;
  await page.getByLabel('Select organism', { exact: true }).focus();
  // Native macOS selects support typeahead even when headless arrow keys open no menu.
  await page.keyboard.press('k');
  await expect.poll(async () => (await status(page)).selectedId).not.toBe(selectedBefore);
  const w = await snapshot(page), selectedId = (await status(page)).selectedId;
  const selected = w.organisms.find(o => o.id === selectedId);
  expect(selected).toBeDefined();
  await page.getByRole('button', { name: 'View full genome' }).click();
  await expect(page.getByRole('dialog', { name: 'Eleven small instructions.' })).toBeVisible();
  await expect(page.locator('#full-genome .gene-row')).toHaveCount(11);
  await page.getByRole('button', { name: 'Close genome', exact: true }).click();
});

test('flooding a paused world immediately updates ecological phenotype without advancing time', async ({ page }) => {
  await openPaused(page);
  const before = await snapshot(page);
  await page.getByRole('button', { name: 'Environment controls', exact: true }).click();
  await page.getByRole('slider', { name: 'Water level' }).focus(); await page.keyboard.press('End');
  const flooded = await snapshot(page);
  expect(flooded.settings.seaLevel).toBe(.8); expect(flooded.tick).toBe(before.tick); expect(flooded.rng).toBe(before.rng);
  expect(flooded.organisms.map(o => o.genes)).toEqual(before.organisms.map(o => o.genes));
  for (const o of flooded.organisms) expect(o.movement).toBe(movementFor(o.genes, terrainAt(flooded, o.x, o.y)));
  for (const f of flooded.foods) expect(f.aquatic).toBe(terrainAt(flooded, f.x, f.y).habitat === 'water');
  expect(flooded.stats.swimming).toBeGreaterThan(before.stats.swimming);
});

test('planting, introductions and a meteor change the actual world and field notes', async ({ page }) => {
  await openPaused(page);
  const before = await snapshot(page);
  const canvas = page.locator('#world-canvas');
  const point = { x: 550, y: 440 };
  await page.getByRole('button', { name: 'Introduce grazers', exact: true }).click(); await canvas.click({ position: point });
  let w = await snapshot(page);
  expect(w.organisms).toHaveLength(before.organisms.length + 8); expect(w.births).toBe(before.births);
  expect(w.organisms.slice(-8).every(o => o.parentId === null && o.generation === 0)).toBe(true);
  await page.getByRole('button', { name: 'Introduce a predator', exact: true }).click(); await canvas.click({ position: point });
  w = await snapshot(page); expect(w.stats.predators).toBe(before.stats.predators + 3);
  await page.getByRole('button', { name: 'Plant food', exact: true }).click(); await canvas.click({ position: point });
  w = await snapshot(page); expect(w.foods).toHaveLength(before.foods.length); expect(w.events[0].text).toMatch(/bloom of food/);
  await page.getByRole('button', { name: 'Meteor strike', exact: true }).click(); await canvas.click({ position: point });
  w = await snapshot(page); expect(w.deaths).toBeGreaterThanOrEqual(before.deaths + 11); expect(w.events[0].text).toMatch(/meteor strikes/i);
  expect((await status(page)).interventionCount).toBe(4); expect(w.tick).toBe(before.tick);
  await expect(page.locator('#event-list')).toContainText('meteor strikes');
});

test('saving and restoring recovers the exact evolved state and future stepping', async ({ page }) => {
  await openPaused(page);
  for (let i = 0; i < 25; i++) await page.getByRole('button', { name: 'Advance one second', exact: true }).click();
  const saved = await snapshot(page);
  expect(saved.births).toBeGreaterThan(0);
  expect(saved.organisms.some(o => o.parentId !== null && o.generation > 0)).toBe(true);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('World saved');
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Advance one second', exact: true }).click();
  const expectedFuture = await snapshot(page);
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  expect((await status(page)).paused).toBe(true); expect(await snapshot(page)).toEqual(saved);
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Advance one second', exact: true }).click();
  expect(await snapshot(page)).toEqual(expectedFuture);
  await page.reload(); await page.getByRole('button', { name: 'Pause simulation', exact: true }).click();
  await page.getByRole('button', { name: 'Restore', exact: true }).click(); expect(await snapshot(page)).toEqual(saved);
});

test('damaged saved data reports failure while preserving the live world', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('moped.world.v1', '{broken'));
  await openPaused(page);
  const before = await snapshot(page);
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('saved world could not be read');
  expect(await snapshot(page)).toEqual(before);
});

test('field guide freezes the simulation while open and resumes when dismissed', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open field guide', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Small lives. Real inheritance.' })).toBeVisible();
  const before = await snapshot(page); await page.waitForTimeout(200); expect(await snapshot(page)).toEqual(before);
  await expect(page.getByRole('dialog')).toContainText('asexual budding');
  await page.getByRole('button', { name: 'Back to the wild' }).click();
  await expect.poll(async () => (await snapshot(page)).tick).toBeGreaterThan(before.tick);
});

test('camera zoom and pan are reversible and fit displays the whole world', async ({ page }) => {
  await openPaused(page);
  await page.getByRole('button', { name: 'Fit world in view', exact: true }).click();
  await expectWorldFits(page);
  const original = (await status(page)).camera;
  await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
  expect((await status(page)).camera.zoom).toBeGreaterThan(original.zoom);
  const canvas = page.locator('#world-canvas'), bounds = (await canvas.boundingBox())!;
  await page.mouse.move(bounds.x + 600, bounds.y + 450); await page.mouse.down(); await page.mouse.move(bounds.x + 690, bounds.y + 490, { steps: 6 }); await page.mouse.up();
  expect((await status(page)).camera.x).not.toBe(original.x);
  await canvas.focus(); await page.keyboard.press('0');
  expect((await status(page)).camera).toEqual(original); await expectWorldFits(page);
});

test('desktop presentation has no overflow and produces reviewable screenshots', async ({ page }, testInfo) => {
  await openPaused(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await expect(page.getByRole('heading', { name: 'The living shore', exact: true })).toBeVisible();
  await expect(page.locator('#specimen-canvas')).toBeVisible();
  await attachScreenshot(page, testInfo, 'living-shore-desktop');
  await page.getByRole('tab', { name: 'Population', exact: true }).click();
  await attachScreenshot(page, testInfo, 'population-desktop');
});


test('restoring an extinct world clears the previous specimen instead of showing stale life', async ({ page }) => {
  const empty = { format: 1, world: createWorld({ seed: 'empty-world', population: 0 }), goal: 'observe', goalCompleted: false };
  await page.addInitScript(value => localStorage.setItem('moped.world.v1', JSON.stringify(value)), empty);
  await openPaused(page);
  const previousName = await page.locator('#organism-name').textContent();
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  expect((await snapshot(page)).organisms).toHaveLength(0);
  await expect(page.locator('#extinction-card')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No living specimen', exact: true })).toBeVisible();
  await expect(page.locator('#organism-name')).not.toHaveText(previousName!);
  await expect(page.locator('#follow')).toBeDisabled();
  await expect(page.locator('#all-genes')).toBeDisabled();
  await expect(page.locator('#creature-select option')).toHaveCount(0);
  await page.getByRole('button', { name: 'Introduce new life', exact: true }).click();
  const revived = await snapshot(page);
  expect(revived.organisms).toHaveLength(8);
  await expect(page.locator('#inspector-content')).toBeVisible();
  await expect(page.locator('#empty-inspector')).toBeHidden();
  const revivedSelection = (await status(page)).selectedId;
  expect(revived.organisms.some(o => o.id === revivedSelection)).toBe(true);
});

test('unsupported snapshot settings are rejected before replacing the current world', async ({ page }) => {
  const saved = { format: 1, world: createWorld({ seed: 'damaged-settings' }), goal: 'observe', goalCompleted: false };
  Object.assign(saved.world.settings, { unsupported: 1 });
  await page.addInitScript(value => localStorage.setItem('moped.world.v1', JSON.stringify(value)), saved);
  await openPaused(page);
  const before = await snapshot(page);
  await page.getByRole('button', { name: 'Restore', exact: true }).click();
  await expect(page.locator('#toast')).toContainText('saved world could not be read');
  expect(await snapshot(page)).toEqual(before);
});

test('flight observation requires descendants rather than completing from the founders', async ({ page }) => {
  await openPaused(page);
  await page.getByRole('button', { name: 'New world', exact: true }).click();
  await page.getByLabel('Something to watch for').selectOption('flight');
  await page.getByRole('button', { name: 'Let there be life' }).click();
  await page.getByRole('button', { name: 'Pause simulation', exact: true }).click();
  expect((await snapshot(page)).maxGeneration).toBe(0);
  expect((await status(page)).goalCompleted).toBe(false);
});
