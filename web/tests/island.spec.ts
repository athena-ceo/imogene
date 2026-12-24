// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island as a person finds it, on this computer's graphics card.
import { expect, type Page, test } from '@playwright/test';

type Place = { x: number; z: number };
declare global {
  interface Window {
    island: { walker: { at: Place }; land: () => void; show: (role: string) => void; stop: () => void; moment: (dt: number) => void };
  }
}

const place = (page: Page): Promise<Place> => page.evaluate(() => ({ ...window.island.walker.at }));
const far = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.z - b.z);
/** What a part of the screen shows, as one picture. */
const seen = async (page: Page): Promise<string> => (await page.locator('#view').screenshot()).toString('base64');

let wrong: string[];
test.beforeEach(async ({ page }) => {
  wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ contentType: 'text/css', body: '' }));
  await page.goto('/world.html');
  await page.waitForFunction(() => window.island, null, { timeout: 45_000 });
  await page.evaluate(() => window.island.land());
});
test.afterEach(() => expect(wrong).toEqual([]));

test('a person walks on the island with the keyboard', async ({ page }) => {
  const from = await place(page);
  await page.keyboard.down('w');
  await expect.poll(async () => far(from, await place(page))).toBeGreaterThan(3);
  await page.keyboard.up('w');
});

test('an object shows its image and its formula, and the card closes by its button and by Escape', async ({ page }) => {
  const card = page.locator('#card');
  for (const close of [() => card.getByRole('button').click(), () => page.keyboard.press('Escape')]) {
    await page.evaluate(() => window.island.show('cap'));
    await expect(card.getByRole('heading')).toHaveText('Red maze');
    await expect(card.locator('pre')).toContainText('diffusion');
    await expect(page.locator('#hint')).toHaveCSS('opacity', '0');
    const colours = await card.locator('canvas').evaluate((c: HTMLCanvasElement) => {
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      return new Set(Array.from({ length: 400 }, (_, i) => d.slice(i * 4800, i * 4800 + 3).join())).size;
    });
    expect(colours).toBeGreaterThan(20);
    await close();
    await expect(card).toBeHidden();
  }
});

test('the island is drawn, and is alive while nobody moves', async ({ page }) => {
  await page.evaluate(() => window.island.stop());
  await page.waitForTimeout(2000); // the opening words have faded
  const before = await seen(page);
  expect(before.length).toBeGreaterThan(100_000); // an empty view is a very small picture
  await page.evaluate(() => { for (let i = 0; i < 60; i++) window.island.moment(0.05); });
  expect(await seen(page)).not.toBe(before);
});
