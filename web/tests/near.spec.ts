// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Life on the island, in a real browser with a graphics card.
import { expect, type Page, test } from '@playwright/test';
import type { InstancedMesh, PerspectiveCamera, Vector3 } from 'three';
import type { Creature } from '../src/creatures/genes';
import type { Living } from '../src/ecosystem/near/living';
import type { View } from '../src/ecosystem/near/view';
import type { Visit } from '../src/ecosystem/near/visit';
import { act, acts, menu } from './watched';

declare const living: Pick<Living, 'chronicle' | 'pace' | 'tick'> & { view: View; visit: Visit | null };

/** On an island, with those who are proposed, until so many steps were lived. */
async function open(page: Page, lived: number, language: 'en' | 'fr' = 'en'): Promise<string[]> {
  const troubles: string[] = [];
  page.on('pageerror', (e) => troubles.push(e.message));
  page.on('console', (m) => /WebGL|Shader/.test(m.text()) && troubles.push(m.text()));
  await page.goto('/near.html?seed=3');
  if (language === 'fr') await page.getByRole('button', { name: 'FR' }).click();
  const ashore = page.getByRole('button', { name: { en: 'Put them ashore', fr: 'Les débarquer' }[language] });
  await expect(page.locator('.choices button[aria-pressed=true] .face img').first()).toBeVisible({ timeout: 30_000 });
  await ashore.click();
  await page.evaluate(() => void (living.pace.above = 4000));
  await page.waitForFunction((n) => living.chronicle.now > n, lived);
  return troubles;
}
const there = (page: Page) => page.waitForFunction(() => living.visit, null, { timeout: 30_000 });
/** Down to one of a family, or to the next of them. */
async function meet(page: Page, which: 'first' | 'last'): Promise<void> {
  await page.locator('.families button:not(:disabled)')[which]().click();
  await page.getByRole('button', { name: 'Go and see one' }).click();
}
/** What the one that is followed is, and what it does. */
const doing = (page: Page) => menu(page).locator('.who-is small');
/** The whole menu, which may have been left folded. */
async function unfolded(page: Page): Promise<void> {
  const fold = page.locator('.fold-it');
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
}

test('one comes down to a hunt, sees it through, goes back a little, and rises again', async ({ page }) => {
  const troubles = await open(page, 7000);
  await page.getByRole('button', { name: 'See a hunt' }).click({ timeout: 30_000 });
  await there(page);
  await expect(doing(page)).toHaveText(/^A hunter\. /);
  await page.locator('.tempo input').fill('2.5');
  await expect(doing(page)).toHaveText(/Striking$/, { timeout: 30_000 });
  await expect(doing(page)).toHaveText(/Eating its prey$/);
  const [tick, who] = await page.evaluate(() => [living.tick, living.view.followed] as const);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'A little earlier' }).click();
  await expect.poll(() => page.evaluate(() => living.tick)).toBeLessThan(tick - 10);
  expect(await page.evaluate(() => living.view.followed)).toBe(who);
  await page.getByRole('button', { name: 'Back up' }).click();
  await expect(menu(page)).toBeHidden();
  await expect.poll(() => page.evaluate(() => living.view.far)).toBeGreaterThan(100);
  expect(troubles).toEqual([]);
});

test('a touch brings one down there; one follows a birth to the parent and its young', async ({ page }) => {
  const troubles = await open(page, 5000);
  await meet(page, 'last');
  await there(page);
  await expect(menu(page)).toBeVisible();
  // each touch on a family goes on to another of them
  await page.getByRole('button', { name: 'Pause' }).click();
  const met = new Set<number | null>();
  for (let k = 0; k < 4; k++) {
    await meet(page, 'last');
    met.add(await page.evaluate(() => living.view.followed));
  }
  expect(met.size).toBe(4);
  await page.getByRole('button', { name: 'Play' }).click();
  const child = await page.evaluate(() => {
    const { id, born, parent } = living.visit!.seen.get(living.view.followed!)!.animal;
    return { id, born, parent };
  });
  expect(child.parent).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Go back to its birth' }).click();
  await page.waitForFunction((id) => living.view.followed === id, child.parent);
  expect(await page.evaluate(() => living.tick)).toBeLessThan(child.born);
  await page.waitForFunction((id) => living.visit!.seen.has(id), child.id);
  await page.getByRole('button', { name: 'Its young' }).click();
  expect(await page.evaluate(() => living.view.followed)).toBe(child.id);
  // what it does stays in sight when the rest is folded away
  await page.locator('.fold-it').click();
  await expect(doing(page)).toBeVisible();
  await expect(acts(page, 'Look')).toBeHidden();
  expect(troubles).toEqual([]);
});

test('a pattern is seen as it is drawn, and each animal shows its own', async ({ page }) => {
  const troubles = await open(page, 400);
  await meet(page, 'first');
  await there(page);
  await page.waitForFunction(() => living.view.followed);
  const [spread, again, other] = await page.evaluate(async () => {
    const { SKINS } = (await import('../src/creatures/wardrobe' + '.ts')) as typeof import('../src/creatures/wardrobe');
    const looks = living.view.looks(SKINS.map((s) => ({ ...s, urls: [] })), 1);
    const wide = (g: 'coat' | 'coarse' | 'strong') => Math.max(...looks.map((l) => l[g])) - Math.min(...looks.map((l) => l[g]));
    // the same animals, by their genes alone
    const { view, visit } = living;
    const { domElement } = (view as unknown as { setting: { renderer: { domElement: HTMLCanvasElement } } }).setting.renderer;
    const seen = [[0.1, 0.1], [0.1, 0.1], [0.9, 0.9]].map(([coarse, strong]) => {
      for (const { animal } of visit!.seen.values()) Object.assign(animal.genes, { 10: coarse, 11: strong });
      view.below(visit!);
      view.moment(0);
      const canvas = Object.assign(document.createElement('canvas'), { width: domElement.width, height: domElement.height });
      const c = canvas.getContext('2d')!;
      c.drawImage(domElement, 0, 0);
      return c.getImageData(0, 0, canvas.width, canvas.height).data;
    });
    // some graphics cards round a few dots another way each time they draw the same: how many dots differ is what tells
    const unlike = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => a.reduce((n, v, k) => n + Number(k % 4 === 0 && Math.max(Math.abs(v - b[k]!), Math.abs(a[k + 1]! - b[k + 1]!), Math.abs(a[k + 2]! - b[k + 2]!)) > 8), 0);
    return [(['coat', 'coarse', 'strong'] as const).map(wide), unlike(seen[0]!, seen[1]!), unlike(seen[0]!, seen[2]!)] as const;
  });
  for (const w of spread) expect(w).toBeGreaterThan(0.4);
  expect(again).toBeLessThan(50);
  expect(other).toBeGreaterThan(200); // the fewer animals there are in sight, the fewer dots
  expect(troubles).toEqual([]);
});

test('on a phone and in French, everything fits', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const troubles = await open(page, 2500, 'fr');
  await page.getByRole('button', { name: 'Voir une naissance' }).click({ timeout: 30_000 });
  await there(page);
  await unfolded(page);
  await expect(acts(page, 'Dedans')).toBeVisible();
  const [its, foot] = [(await menu(page).boundingBox())!, (await page.locator('footer .time').boundingBox())!];
  expect(its.y + its.height).toBeLessThanOrEqual(foot.y);
  expect(its.y).toBeGreaterThan(844 * 0.4); // there is room left to see the animals
  for (const b of await page.locator('button:visible').all()) {
    const box = (await b.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  expect(troubles).toEqual([]);
  await page.close();
});

for (const [width, height] of [[390, 844], [360, 640]] as const)
  test(`on a phone of ${width} by ${height}, an animal is seen above its mind`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const troubles = await open(page, 600, 'fr');
    await page.evaluate(() => void (living.pace.above = 1));
    await page.locator('.families button:not(:disabled)').first().click();
    await page.getByRole('button', { name: 'Aller en voir un' }).click();
    await there(page);
    await page.waitForFunction(() => living.view.followed);
    await unfolded(page);
    await act(page, 'Dedans', 'Son esprit');
    const mind = page.locator('.mind');
    await expect(mind.locator('canvas')).toBeVisible();
    const top = (await mind.boundingBox())!.y;
    const said = (await page.locator('.when').boundingBox())!;
    expect(top).toBeGreaterThanOrEqual(height * 0.4);
    const seen = (): Promise<{ x: number; y: number }> =>
      page.evaluate(() => {
        const { view, visit } = living;
        const inner = view as unknown as { camera: PerspectiveCamera; placed(s: object, into: Vector3): Vector3 };
        const { x, y } = inner.placed(visit!.seen.get(view.followed!)!, inner.camera.position.clone()).project(inner.camera);
        return { x: ((x + 1) / 2) * innerWidth, y: ((1 - y) / 2) * innerHeight };
      });
    await expect.poll(async () => {
      const { x, y } = await seen();
      return x > width * 0.2 && x < width * 0.8 && y > said.y + said.height && y < top;
    }, { timeout: 20_000 }).toBe(true);
    // what a node says stays in the part of the sheet that is in sight
    await mind.locator('[data-node]').first().click();
    const note = (await mind.locator('.note').boundingBox())!;
    expect(note.y).toBeGreaterThanOrEqual(top);
    expect(note.y + note.height).toBeLessThanOrEqual(height);
    expect(troubles).toEqual([]);
    await page.close();
  });

test('no dot of the map gets into a portrait taken while animals live there', async ({ page }) => {
  const troubles = await open(page, 1500);
  await page.getByRole('button', { name: 'Pause' }).click();
  const [seen, without, after] = await page.evaluate(async () => {
    const from = <T>(path: string): Promise<T> => import(path) as Promise<T>;
    const { nursery } = await from<typeof import('../src/creatures/home')>('/src/creatures/home.ts');
    const { SKINS } = await from<typeof import('../src/creatures/wardrobe')>('/src/creatures/wardrobe.ts');
    const { default: founders } = await from<{ default: { creature: Creature }[] }>('/src/creatures/founders.json');
    const { livesIn } = await from<typeof import('../src/creatures/genes')>('/src/creatures/genes.ts'); // what runs in the page is loaded there
    const { creature } = founders.find((f) => livesIn(f.creature as unknown as Creature) === 'land')!;
    const born = await nursery().ask({ kind: 'flesh', creature });
    const marks = (living.view as unknown as { marks: InstancedMesh }).marks;
    /** How much of a portrait has the colour of a grazer's dot. */
    const blue = async (): Promise<number> => {
      const img = new Image();
      img.src = (await living.view.portrait({ key: 'one', born, skin: SKINS[creature.skin]! }))!;
      await img.decode();
      const pen = new OffscreenCanvas(100, 100).getContext('2d')!;
      pen.drawImage(img, 0, 0, 100, 100);
      const { data } = pen.getImageData(0, 0, 100, 100);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i]! < 70 && Math.abs(data[i + 1]! - 155) < 30 && data[i + 2]! > 180) n++;
      return n;
    };
    // a dot right behind the one that sits, whatever chance has made of the herd
    const { x, y, z } = (living.view as unknown as { range: { home: Vector3 } }).range.home;
    marks.setMatrixAt(0, marks.matrixWorld.clone().makeScale(3, 3, 3).setPosition(x, y, z));
    marks.instanceMatrix.needsUpdate = true;
    const seen = await blue();
    marks.visible = false;
    const without = await blue();
    marks.visible = true;
    await blue();
    return [seen, without, marks.visible] as const;
  });
  expect(Math.abs(seen - without)).toBeLessThan(20);
  expect(after).toBe(true);
  expect(troubles).toEqual([]);
});
