// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures and their skins, on this computer's graphics card. The screens around them are tested in menagerie.spec.ts.
import { expect, type Page, test } from '@playwright/test';
import type { Menagerie } from '../src/creatures/menagerie';
import type { Named } from '../src/creatures/wardrobe';
import family from '../src/screens/family.json' with { type: 'json' };

declare global {
  interface Window {
    world: Menagerie;
    skins: Record<string, Named>;
  }
}
const KINDS = ['Hundred', 'Quintet', 'Pip'];
const HERD = 3; // Pip, here
const OWN = { flower: family.flower, eleven: family.eleven };

let wrong: string[];
test.beforeEach(async ({ page }) => {
  wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  await page.goto('/bench.html');
  await page.evaluate(
    async ([kinds, herd, own]) => {
      const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
      const [{ Menagerie }, { shore }, { serve }, { SKINS }, { load }, { wild }, founders] = await Promise.all(['creatures/menagerie.ts', 'creatures/shore.ts', 'creatures/nursery.ts', 'creatures/wardrobe.ts', 'studio.ts', 'world/isle.ts', 'creatures/founders.json'].map(from));
      const mine = Object.entries(own).map(([id, { text, tree }]) => ({ id, name: id, formula: text, tree, photos: [] }));
      const photo = { id: 'photo', name: 'photo', formula: '(free (photo))', tree: ['free', ['photo']], photos: [await load('/sample.jpg')] };
      window.skins = Object.fromEntries([...SKINS, ...mine, photo].map((s: Named) => [s.id, s]));
      const land = { seed: 3 };
      const worn = Object.fromEntries(Object.entries(wild(land)).map(([place, image]) => [place, { worn: image }]));
      window.world = await Menagerie.open(document.body, shore({ land, worn }), [], () => undefined);
      const list = kinds.map((name) => {
        const { creature } = founders.default.find((f: { name: string }) => f.name === name);
        return { key: name, born: serve({ kind: 'flesh', creature }), skin: SKINS[creature.skin], many: name === 'Pip' ? herd : 1 };
      });
      await window.world.show(list, false);
    },
    [KINDS, HERD, OWN] as const,
  );
});
test.afterEach(() => expect(wrong).toEqual([]));

const dress = (page: Page, key: string, skin: string): Promise<void> =>
  page.evaluate(([key, skin]) => window.world.wear(window.world.animals.filter((a) => window.world.keyOf(a) === key), window.skins[skin]!), [key, skin] as const);
const wearing = (page: Page): Promise<string[]> => page.evaluate(() => window.world.animals.map((a) => a.wearing));
/** The flesh of each creature, as one number. */
const flesh = (page: Page): Promise<number[]> =>
  page.evaluate(() => window.world.animals.map((a) => (a.skin.geometry.getAttribute('position').array as Float32Array).reduce((sum, v, i) => sum + v * ((i % 97) + 1), 0)));

test('another skin changes its flesh, and nobody else’s, until it has its first one back', async ({ page }) => {
  const [worn, before] = [await wearing(page), await flesh(page)];
  expect(worn).toHaveLength(2 + HERD);
  await dress(page, 'Hundred', 'Blue cells');
  expect(await wearing(page)).toEqual(worn.with(0, 'Blue cells'));
  const changed = await flesh(page);
  expect(changed[0]).not.toBe(before[0]);
  expect(changed.with(0, 0)).toEqual(before.with(0, 0));
  await dress(page, 'Hundred', worn[0]!);
  expect(await flesh(page)).toEqual(before);
});

test('a herd is dressed together', async ({ page }) => {
  const before = await flesh(page);
  await dress(page, 'Pip', 'Blue cells');
  const [worn, changed] = [await wearing(page), await flesh(page)];
  expect(worn.map((w) => w === 'Blue cells')).toEqual([false, false, true, true, true]);
  expect(changed.map((f, i) => f !== before[i])).toEqual([false, false, true, true, true]);
});

test('images of one’s own are worn, each with its own relief, even one made from a photo', async ({ page }) => {
  const seen = new Set<number>();
  for (const id of ['flower', 'eleven', 'photo']) {
    await dress(page, 'Hundred', id);
    expect((await wearing(page))[0]).toBe(id);
    seen.add((await flesh(page))[0]!);
  }
  expect(seen.size).toBe(3);
});

test('they walk, and are seen', async ({ page }) => {
  const gone = await page.evaluate(() => {
    const { world } = window;
    const from = world.animals.map((a) => a.at.clone());
    for (let i = 0; i < 160; i++) world.moment(0.05, i === 159);
    return world.animals.map((a, i) => a.at.distanceTo(from[i]!));
  });
  for (const d of gone) expect(d).toBeGreaterThan(0.3);
});

test('no skin covers the eyes of any of the first creatures', async ({ page }) => {
  const hidden = await page.evaluate(async () => {
    const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
    const [{ serve }, founders] = await Promise.all(['creatures/nursery.ts', 'creatures/founders.json'].map(from));
    const land = founders.default.filter((f: { creature: { afloat: boolean; bed?: boolean } }) => !f.creature.afloat && !f.creature.bed);
    const found: string[] = [];
    for (const skin of ['Blue cells', 'Overlapping scales', 'flower', 'photo']) {
      await window.world.show(land.map((f: { name: string; creature: object }) => ({ key: f.name, born: serve({ kind: 'flesh', creature: f.creature }), skin: window.skins[skin], many: 1 })), false);
      window.world.wear(window.world.animals, window.skins[skin]!);
      for (const a of window.world.animals) {
        const at = a.skin.geometry.getAttribute('position').array;
        for (const { home } of (a as unknown as { eyes: { home: { elements: number[] } }[] }).eyes) {
          const e = home.elements;
          const wide = Math.hypot(e[8]!, e[9]!, e[10]!);
          const out = [8, 9, 10].map((k) => -e[k]! / wide);
          let over = 0; // how far the skin in front of the middle of the eye reaches, in radii of the eye
          for (let i = 0; i < at.length; i += 3) {
            const d = [0, 1, 2].map((k) => at[i + k]! - e[12 + k]!);
            const along = d[0]! * out[0]! + d[1]! * out[1]! + d[2]! * out[2]!;
            if (Math.hypot(...d.map((v, k) => v - along * out[k]!)) < wide * 0.4 && along < wide * 3) over = Math.max(over, along / wide);
          }
          if (over > 0.9) found.push(`${window.world.keyOf(a)} in ${skin}: ${over.toFixed(2)}`);
        }
      }
    }
    return found;
  });
  expect(hidden).toEqual([]);
});
