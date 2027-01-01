// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Creatures sitting for their portrait, on this computer's graphics card. The screens around them are tested in album.spec.ts.
import { expect, test } from '@playwright/test';
import type { Group, PerspectiveCamera, Vector3 } from 'three';
import type { Animal } from '../src/creatures/animal';
import type { Rows } from '../src/creatures/family';
import type { Sitter } from '../src/creatures/portraits';
import type { Sitting } from '../src/creatures/sitting';

declare global {
  interface Window {
    sitting: Sitting;
    cast: Sitter[];
    /** How far from the middle of the picture the head of each one is, 1 being its edge: across, then up. */
    heads: () => [number, number][];
  }
}
const [W, H] = [400, 500];

let wrong: string[];
test.beforeEach(async ({ page }) => {
  wrong = [];
  page.on('pageerror', (e) => wrong.push(e.message));
  page.on('console', (m) => m.type() === 'error' && wrong.push(m.text()));
  await page.goto('/bench.html');
  await page.evaluate(
    async ([w, h]) => {
      const from = (name: string) => import(/* @vite-ignore */ `/src/${name}`);
      const [{ Sitting }, { shore }, { serve }, { SKINS }, { wild }, founders] = await Promise.all(['creatures/sitting.ts', 'creatures/shore.ts', 'creatures/nursery.ts', 'creatures/wardrobe.ts', 'world/isle.ts', 'creatures/founders.json'].map(from));
      const stage = Object.assign(document.createElement('div'), { style: `position:fixed;left:0;top:0;width:${w}px;height:${h}px` });
      document.body.replaceChildren(stage);
      const land = { seed: 3 };
      const worn = Object.fromEntries(Object.entries(wild(land)).map(([place, image]) => [place, { worn: image }]));
      window.cast = founders.default.filter((f: { creature: { afloat: boolean; bed?: boolean } }) => !f.creature.afloat && !f.creature.bed).map(({ name, creature }: { name: string; creature: { skin: number } }) => ({ key: name, born: serve({ kind: 'flesh', creature }), skin: SKINS[creature.skin] }));
      window.sitting = await Sitting.open(stage, shore({ land, worn }), window.cast.map((s) => s.skin), () => undefined);
      window.heads = () => {
        // what a sitting keeps to itself
        const { sitters, camera, brow, stage: steps } = window.sitting as unknown as { sitters: { animal: Animal }[]; camera: PerspectiveCamera; brow: (a: Animal) => Vector3; stage: Group };
        return sitters.map(({ animal }) => {
          const { x, y } = brow(animal).applyMatrix4(steps.matrixWorld).project(camera);
          return [x, y];
        });
      };
    },
    [W, H] as const,
  );
});
test.afterEach(async ({ page }) => {
  await page.evaluate(() => window.sitting.close());
  expect(wrong).toEqual([]);
});

test('each of the first creatures is seen in the frame, in several poses', async ({ page }) => {
  const heads = await page.evaluate(() => window.cast.flatMap((s) => [0, 1, 2].map((pose) => (window.sitting.alone(s, pose), [s.key, pose, ...window.heads()[0]!] as const))));
  for (const [who, pose, x, y] of heads) {
    expect(Math.abs(x), `${who} ${pose}`).toBeLessThan(0.86);
    expect(y, `${who} ${pose}`).toBeGreaterThan(-0.62); // the name is below
    expect(y, `${who} ${pose}`).toBeLessThan(0.86);
  }
});

test('a family of any size fits, the oldest above their children and these above the young', async ({ page }) => {
  for (const [grand, parents, young] of [[4, 2, 6], [2, 2, 4], [0, 2, 1], [0, 1, 6], [1, 1, 1], [3, 1, 2]] as const) {
    const heads = await page.evaluate(
      ([g, p, y]) => {
        const all = window.cast;
        const rows: Rows<Sitter> = { grand: all.slice(0, g), parents: all.slice(4, 4 + p), young: all.slice(6, 6 + y) };
        window.sitting.family(rows, rows.parents[0]!.skin, 0);
        return window.heads();
      },
      [grand, parents, young] as const,
    );
    expect(heads).toHaveLength(grand + parents + young);
    for (const [x, y] of heads) {
      expect(Math.abs(x)).toBeLessThan(0.9);
      expect(Math.abs(y)).toBeLessThan(0.86);
    }
    // they were seated from the front: the young, then their parents, then the oldest
    const mean = (some: [number, number][]): number => some.reduce((sum, [, y]) => sum + y, 0) / some.length;
    const [low, middle, high] = [heads.slice(0, young), heads.slice(young, young + parents), heads.slice(young + parents)];
    expect(mean(low)).toBeLessThan(mean(middle));
    if (grand) expect(mean(middle)).toBeLessThan(mean(high));
  }
});

test('a snapshot is kept in its frame at full size, and what is on the screen stays as it was', async ({ page }) => {
  const [size, corner] = await page.evaluate(async () => {
    window.sitting.alone(window.cast[0]!, 0);
    const frame = Object.assign(document.createElement('canvas'), { width: 1200, height: 1500 });
    const g = frame.getContext('2d')!;
    g.fillStyle = '#f0f';
    g.fillRect(0, 0, 60, 60);
    const image = await createImageBitmap(await window.sitting.taken(frame));
    const c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const seen = c.getContext('2d')!;
    seen.drawImage(image, 0, 0);
    return [[image.width, image.height], [...seen.getImageData(30, 30, 1, 1).data]] as const;
  });
  expect(size).toEqual([1200, 1500]);
  expect(corner[0]).toBeGreaterThan(240);
  expect(corner[1]).toBeLessThan(15);
  expect(await page.locator('canvas').evaluate((c: HTMLCanvasElement) => [c.clientWidth, c.clientHeight, c.width / c.height])).toEqual([W, H, W / H]);
});

test('they are never quite still, and a pose is always the same one', async ({ page }) => {
  const shot = () => page.evaluate(() => {
    const c = document.querySelector('canvas')!;
    const s = Object.assign(document.createElement('canvas'), { width: 40, height: 50 });
    const g = s.getContext('2d')!;
    (window.sitting as unknown as { moment: (dt: number) => void }).moment(0);
    g.drawImage(c, 0, 0, 40, 50);
    return [...g.getImageData(0, 0, 40, 50).data];
  });
  const sit = (pose: number) => page.evaluate((p) => (window.sitting.alone(window.cast[9]!, p), window.heads()), pose);
  const [first, other, again] = [await sit(0), await sit(1), await sit(0)];
  expect(again).toEqual(first);
  expect(other).not.toEqual(first);
  const before = await shot();
  await page.evaluate(() => window.sitting.start());
  await page.waitForTimeout(700);
  expect(await shot()).not.toEqual(before);
});
