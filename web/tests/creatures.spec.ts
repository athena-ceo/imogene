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

test('the garden of the seabed grows, is touched, and its crowns draw in', async ({ page }) => {
  test.setTimeout(180_000);
  const seen = await page.evaluate(async () => {
    const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
    const [{ Menagerie }, { waters }, { Garden }, { reef }, { ROOTED }, { child }] = await Promise.all(['creatures/menagerie.ts', 'creatures/waters.ts', 'rooted/garden.ts', 'rooted/reef.ts', 'rooted/first.ts', 'rooted/genome.ts'].map(from));
    window.world.close();
    const world = (window.world = (await Menagerie.open(document.body, waters, [], () => undefined)) as typeof window.world);
    const g = (world.garden = new Garden(world, reef) as NonNullable<typeof world.garden>);
    const garden = Object.fromEntries(Object.entries(ROOTED).map(([name, genes]) => [name, { name, genes }])) as never;
    const middle = (): ReturnType<typeof g.under> => {
      for (let i = 0; i < 4; i++) world.moment(3); // the eye gets there
      return g.under(innerWidth / 2, innerHeight / 2);
    };
    await g.show({ garden, litter: null, open: 'brain' });
    world.look(null, g.still);
    const touched = middle();
    const swum = world.place.obstacles.length;
    // something comes close to one with arms
    await g.show({ garden, litter: null, open: 'plume' });
    const crown = [...(g as unknown as { beds: Map<number, { kind: string; top: { clone(): never }; stand: { uniforms: { shut: { value: number } } } }> }).beds.values()].find((s) => s.kind === 'plume')!;
    const shut = (): number => crown.stand.uniforms.shut.value;
    const wide = shut();
    world.animals.push({ at: crown.top.clone(), moment: () => undefined, close: () => undefined } as never);
    for (let i = 0; i < 20; i++) g.moment(0.05);
    const drawnIn = shut();
    world.clear();
    for (let i = 0; i < 200; i++) g.moment(0.05);
    const again = shut();
    const parent = (ROOTED as Record<string, object>).pipes;
    await g.show({ garden, litter: [0, 1, 2, 3].map((i) => ({ name: `pipes ${i}`, genes: i ? child(parent, i) : parent })) as never, open: 'pipes' });
    world.look(null, g.still);
    middle();
    const across = [0.2, 0.28, 0.36, 0.44, 0.5, 0.56, 0.64, 0.72, 0.8].flatMap((x) => [0.4, 0.45, 0.5, 0.55].map((y) => g.under(innerWidth * x, innerHeight * y)));
    return { touched, swum, wide, drawnIn, again, young: [...new Set(across.filter((k) => k !== null))].sort() };
  });
  expect(seen).toMatchObject({ touched: 'brain', wide: 0, young: [0, 1, 2, 3] });
  expect(seen.swum).toBeGreaterThan(0);
  expect(seen.drawnIn).toBeGreaterThan(0.95);
  expect(seen.again).toBeLessThan(0.05);
});

test('the garden of the meadow grows, is touched, and a cross stands between its parents', async ({ page }) => {
  test.setTimeout(180_000);
  const seen = await page.evaluate(async () => {
    const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
    const [{ Menagerie }, { meadow }, { Garden }, { lawn }, { FLORA }, { cross }] = await Promise.all(['creatures/menagerie.ts', 'flora/meadow.ts', 'rooted/garden.ts', 'flora/lawn.ts', 'flora/first.ts', 'flora/genome.ts'].map(from));
    window.world.close();
    const world = (window.world = (await Menagerie.open(document.body, meadow, [], () => undefined)) as typeof window.world);
    const g = (world.garden = new Garden(world, lawn) as NonNullable<typeof world.garden>);
    const garden = Object.fromEntries(Object.entries(FLORA).map(([name, genes]) => [name, { name, genes }])) as never;
    const look = (): void => {
      world.look(null, g.still);
      for (let i = 0; i < 4; i++) world.moment(3);
    };
    await g.show({ garden, litter: null, open: 'bottle' });
    look();
    const touched = g.under(innerWidth / 2, innerHeight / 2);
    const round = world.place.obstacles.length;
    const { palm, candle } = FLORA as Record<string, object>;
    await g.show({ garden, litter: [palm, ...[1, 2, 3].map((i) => cross(palm, candle, i)), candle].map((genes, i) => ({ name: `cross ${i}`, genes })) as never, open: 'palm' });
    look();
    // from left to right, as their feet are seen
    const feet = (g as unknown as { young: { stand: { mesh: { position: { clone(): { project(c: unknown): { x: number } } } } } }[] }).young.map((s) => s.stand.mesh.position.clone().project(world.camera).x);
    return { touched, round, feet };
  });
  expect(seen.touched).toBe('bottle');
  expect(seen.round).toBeGreaterThan(0);
  expect(seen.feet).toHaveLength(5);
  expect(seen.feet).toEqual([...seen.feet].sort((a, b) => a - b));
  for (const x of seen.feet) expect(Math.abs(x)).toBeLessThan(1);
});

test('one that flies is followed into the air, over the beach', async ({ page }) => {
  test.setTimeout(180_000);
  const seen = await page.evaluate(async () => {
    const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
    const [{ Menagerie }, { sky }, { serve }, { SKINS }, { wild }, founders] = await Promise.all(['creatures/menagerie.ts', 'creatures/shore.ts', 'creatures/nursery.ts', 'creatures/wardrobe.ts', 'world/isle.ts', 'creatures/founders.json'].map(from));
    window.world.close();
    const land = { seed: 3 };
    const worn = Object.fromEntries(Object.entries(wild(land)).map(([place, image]) => [place, { worn: image }]));
    const world = (window.world = (await Menagerie.open(document.body, sky({ land, worn }), [], () => undefined)) as typeof window.world);
    const { creature } = founders.default.find((f: { name: string }) => f.name === 'Needle');
    await world.show([{ key: 'Needle', born: serve({ kind: 'flesh', creature }), skin: SKINS[creature.skin], many: 1 }], false);
    world.look('Needle');
    const [a] = world.animals as [(typeof world.animals)[number]];
    const over = (): number => a.at.y - world.place.ground(a.at.x, a.at.z);
    let high = 0;
    for (let t = 0; t < 15; t += 0.05) {
      world.moment(0.05, false);
      high = Math.max(high, over());
    }
    for (let i = 0; i < 40; i++) world.moment(0.05);
    return { high, where: world.whereabouts(), size: [innerWidth, innerHeight] };
  });
  expect(seen.high).toBeGreaterThan(2);
  expect(seen.where!.x / seen.size[0]!).toBeGreaterThan(0.2);
  expect(seen.where!.x / seen.size[0]!).toBeLessThan(0.8);
});
