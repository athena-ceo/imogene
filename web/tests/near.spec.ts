// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Life on the island, in a real browser with a graphics card.
import { expect, type Page, test } from '@playwright/test';
import type { Living } from '../src/ecosystem/near/living';
import type { View } from '../src/ecosystem/near/view';
import type { Visit } from '../src/ecosystem/near/visit';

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
const doing = (page: Page) => page.locator('.doing');

test('one comes down to a hunt, sees it through, goes back a little, and rises again', async ({ page }) => {
  const troubles = await open(page, 7000);
  await page.getByRole('button', { name: 'See a hunt' }).click({ timeout: 30_000 });
  await there(page);
  await expect(page.getByRole('heading', { name: 'A hunter' })).toBeVisible();
  await page.locator('.tempo input').fill('2.5');
  await expect(doing(page)).toHaveText('Striking', { timeout: 30_000 });
  await expect(doing(page)).toHaveText('Eating its prey');
  const [tick, who] = await page.evaluate(() => [living.tick, living.view.followed] as const);
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.getByRole('button', { name: 'A little earlier' }).click();
  await expect.poll(() => page.evaluate(() => living.tick)).toBeLessThan(tick - 10);
  expect(await page.evaluate(() => living.view.followed)).toBe(who);
  await page.getByRole('button', { name: 'Back up' }).click();
  await expect(page.locator('.one')).toBeHidden();
  await expect.poll(() => page.evaluate(() => living.view.far)).toBeGreaterThan(100);
  expect(troubles).toEqual([]);
});

test('a touch brings one down there; one follows a birth to the parent and its young', async ({ page }) => {
  const troubles = await open(page, 5000);
  await page.locator('.families button:not(:disabled)').last().click();
  await there(page);
  await expect(page.locator('.one')).toBeVisible();
  // each touch on a family goes on to another of them
  await page.getByRole('button', { name: 'Pause' }).click();
  const met = new Set<number | null>();
  for (let k = 0; k < 4; k++) {
    await page.locator('.families button:not(:disabled)').last().click();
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
  await page.locator('.fold').click();
  await expect(doing(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Let it go' })).toBeHidden();
  expect(troubles).toEqual([]);
});

test('a pattern is seen as it is drawn, and each animal shows its own', async ({ page }) => {
  const troubles = await open(page, 400);
  await page.locator('.families button:not(:disabled)').first().click();
  await there(page);
  await page.waitForFunction(() => living.view.followed);
  const [spread, shown] = await page.evaluate(async () => {
    const { SKINS } = (await import('../src/creatures/wardrobe' + '.ts')) as typeof import('../src/creatures/wardrobe');
    const looks = living.view.looks(SKINS.map((s) => ({ ...s, urls: [] })), 1);
    const wide = (g: 'coat' | 'coarse' | 'strong') => Math.max(...looks.map((l) => l[g])) - Math.min(...looks.map((l) => l[g]));
    // the same animal, by its genes alone
    const { view, visit } = living;
    const { animal } = visit!.seen.get(view.followed!)!;
    const { domElement } = (view as unknown as { setting: { renderer: { domElement: HTMLCanvasElement } } }).setting.renderer;
    const seen = [[0.1, 0.1], [0.1, 0.1], [0.9, 0.9]].map(([coarse, strong]) => {
      Object.assign(animal.genes, { 10: coarse, 11: strong });
      view.below(visit!);
      view.moment(0);
      return domElement.toDataURL();
    });
    return [(['coat', 'coarse', 'strong'] as const).map(wide), seen] as const;
  });
  for (const w of spread) expect(w).toBeGreaterThan(0.4);
  expect(shown[0]).toBe(shown[1]);
  expect(shown[0]).not.toBe(shown[2]);
  expect(troubles).toEqual([]);
});

test('on a phone and in French, everything fits', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const troubles = await open(page, 2500, 'fr');
  await page.getByRole('button', { name: 'Voir une naissance' }).click({ timeout: 30_000 });
  await there(page);
  await page.locator('.fold').click();
  await expect(page.getByRole('button', { name: 'Le laisser' })).toBeVisible();
  const [card, foot] = [await page.locator('.one').boundingBox(), await page.locator('footer .acts').boundingBox()];
  expect(card!.y + card!.height).toBeLessThan(foot!.y - 100); // there is room left to see the animals
  for (const b of await page.locator('button:visible').all()) {
    const box = (await b.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
  }
  expect(troubles).toEqual([]);
  await page.close();
});
