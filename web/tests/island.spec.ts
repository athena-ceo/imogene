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

/** Where the eye is once it has come to rest: round the island, above it, and how far from what it looks at. */
const eye = (page: Page): Promise<{ round: number; up: number; far: number; middle: number }> =>
  page.evaluate(() => {
    const { world } = bench;
    world.stop();
    for (let i = 0; i < 60; i++) world.moment(0.05);
    const { x, y, z } = world.camera.position;
    return { round: Math.atan2(x, z), up: y, far: world.camera.position.distanceTo(world.flight.at), middle: Math.hypot(world.flight.at.x, world.flight.at.z) };
  });
/** How far round the eye went, the short way. */
const turned = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

test('from above, a hand turns it and tilts it, and it stays as it was left', async ({ page }) => {
  const before = await eye(page);
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(600, 400, { steps: 5 });
  const held = await eye(page);
  await page.mouse.up();
  expect(turned(before.round, held.round)).toBeLessThan(-0.7);
  expect(held.up).toBeGreaterThan(before.up + 20);
  const later = await eye(page);
  expect(Math.abs(turned(held.round, later.round))).toBeLessThan(0.01);
  expect(await page.evaluate(() => bench.picked)).toEqual([]); // dragging touches nothing
});

test('from above, scrolling comes closer to what is pointed at, and back to the whole island', async ({ page }) => {
  const { width, height } = page.viewportSize()!;
  await page.mouse.move(width * 0.3, height * 0.55);
  const whole = await eye(page);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -200);
  const near = await eye(page);
  expect(near.far).toBeLessThan(whole.far / 3);
  expect(near.middle).toBeGreaterThan(5);
  await page.mouse.wheel(0, -20_000);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -200);
  expect(await page.evaluate(() => { const { camera, island } = bench.world; return camera.position.y - island.land.height(camera.position.x, camera.position.z); })).toBeGreaterThan(1);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, 200);
  const back = await eye(page);
  expect(back.middle).toBeLessThan(0.1);
  expect(back.far).toBeGreaterThan(whole.far);
});

test('from above, two fingers come closer, and touch nothing', async ({ page }) => {
  const whole = await eye(page);
  await page.evaluate(() => {
    const canvas = bench.world.renderer.domElement;
    canvas.setPointerCapture = () => undefined; // these fingers are not real
    const finger = (type: string, pointerId: number, clientX: number): boolean => canvas.dispatchEvent(new PointerEvent(type, { pointerId, clientX, clientY: 300, pointerType: 'touch' }));
    finger('pointerdown', 1, 300);
    finger('pointerdown', 2, 400);
    for (let i = 1; i <= 10; i++) (finger('pointermove', 1, 300 - i * 5), finger('pointermove', 2, 400 + i * 5));
    finger('pointerup', 1, 250);
    finger('pointerup', 2, 450);
  });
  expect((await eye(page)).far).toBeCloseTo(whole.far / 2, 0);
  expect(await page.evaluate(() => bench.picked)).toEqual([]);
});

test('from above, the arrows turn it and come closer', async ({ page }) => {
  const before = await eye(page);
  await page.keyboard.down('ArrowLeft');
  const left = await eye(page);
  await page.keyboard.up('ArrowLeft');
  expect(left.round).not.toBeCloseTo(before.round, 1);
  await page.keyboard.down('ArrowUp');
  const near = await eye(page);
  await page.keyboard.up('ArrowUp');
  expect(near.far).toBeLessThan(before.far / 2);
});

test('one walks with the keyboard once ashore, and only there', async ({ page }) => {
  const from = await place(page);
  await page.keyboard.down('w');
  await page.waitForTimeout(400);
  expect(await place(page)).toEqual(from);
  await page.keyboard.up('w');
  await page.evaluate(() => bench.world.land(true, true));
  await expect.poll(() => page.evaluate(() => bench.hints.at(-1))).toBe('walk');
  await page.keyboard.down('w');
  await expect.poll(async () => far(from, await place(page)), { timeout: 20_000 }).toBeGreaterThan(3);
  await page.keyboard.up('w');
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('the stick can be seen ashore, and walks the way it is dragged', async ({ page }) => {
    const stick = page.locator('.stick');
    await expect(stick).toBeHidden();
    await page.evaluate(() => bench.world.land(true, true));
    await expect(stick).toBeVisible();
    const from = await place(page);
    const { x, y, width, height } = (await stick.boundingBox())!;
    const turn = (): Promise<number> => page.evaluate(() => bench.world.walker.turn);
    const facing = await turn();
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2, y - 60, { steps: 4 });
    await expect.poll(async () => (await place(page)).z, { timeout: 20_000 }).toBeLessThan(from.z - 3); // north, away from the sea
    await page.mouse.up();
    expect(await turn()).toBe(facing);
    expect(await page.evaluate(() => [bench.world.walker.walked > 3, bench.picked])).toEqual([true, []]);
    await page.mouse.move(300, 300);
    await page.mouse.down();
    await page.mouse.move(200, 300, { steps: 4 });
    await page.mouse.up();
    expect(await turn()).not.toBe(facing);
  });

  test('once someone has walked, they are told that things can be touched, for a while', async ({ page }) => {
    const told = await page.evaluate(() => {
      const { world, hints } = bench;
      world.stop();
      world.land(true, true);
      world.moment(0.05);
      world.walker.walked = 20;
      for (let i = 0; i < 300; i++) world.moment(0.05);
      return hints;
    });
    expect(told).toEqual(['fly', 'walk', 'touch', null]);
  });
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
      const { formula, motion } = bench.OWN.stem;
      const photo = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
      photo.getContext('2d')!.fillRect(10, 10, 30, 30);
      bench.world.dress('stem', { formula, motion, tree: free[1]![0] === 'cells' ? ['free', ['grey', free[1]!]] : free, photos: [photo] } as never);
    }, tree as unknown[][]);
    expect(await still(page)).not.toBe(before);
  }
  await page.evaluate(() => bench.world.dress('stem', bench.OWN.stem));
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

test('plants that someone bred grow on it, are touched, and make room again', async ({ page }) => {
  test.setTimeout(120_000);
  const seen = await page.evaluate(async () => {
    const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
    const [{ FLORA }, { child }] = await Promise.all(['flora/first.ts', 'flora/genome.ts'].map(from));
    const { world } = bench;
    world.stop();
    const before = world.island.obstacles.length;
    const plant = (kind: string, seed: number) => ({ name: `${kind} ${seed}`, genes: child(FLORA[kind], seed) });
    await world.plant([plant('bottle', 4), plant('lily', 5)]);
    const meshes = () => world.island.scene.children.filter((o) => o.userData.kind);
    const at = meshes().map((m) => m.position.toArray().join());
    for (let i = 0; i < 4; i++) world.moment(2); // they are grown
    const [one] = meshes().filter((m) => m.userData.kind === 'bottle');
    const spot = one!.position.clone();
    spot.y += 2;
    world.camera.position.copy(spot).add({ x: 0, y: 1, z: 5 } as never);
    world.camera.lookAt(spot);
    world.camera.updateMatrixWorld();
    (world as unknown as { pick: (x: number, y: number) => void }).pick(innerWidth / 2, innerHeight / 2);
    const among = world.island.obstacles.length;
    // another of its line takes its place, and nothing else moves
    await world.plant([plant('bottle', 6), plant('lily', 5)]);
    const then = meshes().map((m) => m.position.toArray().join());
    await world.plant([]);
    return { before, among, after: world.island.obstacles.length, kinds: [...new Set(at)].length, same: [...at].sort().join() === [...then].sort().join(), left: meshes().length, touched: bench.touched };
  });
  expect(seen.kinds).toBeGreaterThan(3);
  expect(seen.among).toBeGreaterThan(seen.before);
  expect(seen).toMatchObject({ after: seen.before, same: true, left: 0, touched: ['bottle'] });
});
