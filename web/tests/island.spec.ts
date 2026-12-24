// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island itself, on this computer's graphics card. The screen around it is tested in garden-island.spec.ts.
import { expect, type Page, test } from '@playwright/test';
import type { Bench } from '../src/world/bench';

declare const bench: Bench;

type Place = { x: number; z: number };
const place = (page: Page): Promise<Place> => page.evaluate(() => ({ ...bench.world.walker.at }));
const far = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.z - b.z);
const picture = async (page: Page): Promise<string> => (await page.screenshot()).toString('base64');
/** The island at one moment, always the same one. */
const still = async (page: Page): Promise<string> => {
  await page.evaluate(() => (bench.world.stop(), bench.world.moment(0)));
  return picture(page);
};

let wrong: string[];
test.beforeEach(async ({ page }) => {
  wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  await page.goto('/world.html');
  await page.waitForFunction(() => 'bench' in window);
  await page.evaluate(async () => void (bench.world = await bench.open()));
});
test.afterEach(() => expect(wrong).toEqual([]));

test('it is seen whole from above, and is alive while nobody moves', async ({ page }) => {
  const { near, middle } = await page.evaluate(() => {
    const { world } = bench;
    world.stop();
    for (let i = 0; i < 30; i++) world.moment(0.05);
    const p = world.camera.position.clone().set(0, 7, 0).project(world.camera);
    return { near: world.camera.position.length(), middle: Math.hypot(p.x, p.y) };
  });
  expect(near).toBeLessThan(160);
  expect(middle).toBeLessThan(0.05);
  const before = await picture(page);
  expect(before.length).toBeGreaterThan(100_000); // an empty view is a very small picture
  await page.evaluate(() => { for (let i = 0; i < 60; i++) bench.world.moment(0.05); });
  expect(await picture(page)).not.toBe(before);
});

test('one walks with the keyboard once ashore, and only there', async ({ page }) => {
  const from = await place(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(400);
  expect(await place(page)).toEqual(from);
  await page.keyboard.up('w');
  await page.evaluate(() => bench.world.land(true, true));
  await expect.poll(() => page.evaluate(() => bench.hints.at(-1))).toBe(true);
  await page.keyboard.down('w');
  await expect.poll(async () => far(from, await place(page)), { timeout: 20_000 }).toBeGreaterThan(3);
  await page.keyboard.up('w');
});

test('arriving by sea ends on the beach, and a key hurries it', async ({ page }) => {
  const height = (): Promise<number> => page.evaluate(() => bench.world.camera.position.y);
  await page.evaluate(() => (bench.world.stop(), bench.world.land(true, false), bench.world.moment(0.05)));
  expect(await height()).toBeGreaterThan(15);
  await page.keyboard.press('w');
  await page.evaluate(() => bench.world.moment(0.05));
  expect(await height()).toBeLessThan(5);
});

test('what is touched says what it is', async ({ page }) => {
  await page.evaluate(() => (bench.world.stop(), bench.world.show('shell')));
  await page.evaluate(() => { for (let i = 0; i < 120; i++) bench.world.moment(0.05); });
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height / 2);
  await page.mouse.click(width / 2, 4);
  expect(await page.evaluate(() => bench.picked)).toEqual(['shell', 'sky']);
});

test('another image is worn at once, free or with parts, and taken off again', async ({ page }) => {
  await page.evaluate(() => { const { world } = bench; world.stop(); world.show('stem'); for (let i = 0; i < 120; i++) world.moment(0.05); });
  const before = await still(page);
  for (const tree of [['free', ['cells', 3, 1]], ['free', ['look', ['photo']]]]) {
    await page.evaluate((free) => {
      const { formula, motion } = bench.WILD.stem;
      const photo = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
      photo.getContext('2d')!.fillRect(10, 10, 30, 30);
      bench.world.dress('stem', { formula, motion, tree: free[1]![0] === 'cells' ? ['free', ['grey', free[1]!]] : free, photos: [photo] } as never);
    }, tree as unknown[][]);
    expect(await still(page)).not.toBe(before);
  }
  await page.evaluate(() => bench.world.dress('stem', bench.WILD.stem));
  expect(await still(page)).toBe(before);
});

test('it can be left and opened again many times, and gives the graphics card back', async ({ page }) => {
  await page.evaluate(async () => {
    bench.world.close();
    // a browser takes back the oldest of sixteen or so, and would say it: each island uses four
    for (let i = 0; i < 6; i++) (await bench.open()).close();
    bench.world = await bench.open();
  });
  expect((await still(page)).length).toBeGreaterThan(100_000);
  await expect(page.locator('canvas')).toHaveCount(1);
});
