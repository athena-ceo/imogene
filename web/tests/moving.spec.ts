// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// An evolution is still or moving (Harley, 2026-12-24). One image moves at a time, and never without being asked where the
// device wants less motion.
import type { Page } from '@playwright/test';
import { act, expect, noSideways, test, words } from './watched';

const turn = (page: Page, name = 'Moving images') => page.getByRole('switch', { name });
const moving = (page: Page) => page.locator('.mover.on');
const look = (page: Page, n: number) => words(page, `Look closer at image ${n}`);
const onPhone = (): boolean => test.info().project.name === 'phone';

async function begin(page: Page, moves: boolean): Promise<void> {
  await page.goto('/new');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await expect(turn(page)).not.toBeChecked();
  if (moves) await turn(page).click();
  await noSideways(page);
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
}

/** Whether what moves is drawn differently after a while. */
const changes = (page: Page): Promise<boolean> =>
  moving(page).evaluate(async (c: HTMLCanvasElement) => {
    const before = c.toDataURL();
    // a busy computer may take its time to draw the next one
    for (let n = 0; n < 10; n++) {
      await new Promise((r) => setTimeout(r, 700));
      if (c.toDataURL() !== before) return true;
    }
    return false;
  });

test('the first images show how they would move, and the evolution begins as it was seen', async ({ page }) => {
  await page.goto('/new');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  const first = page.locator('.pool .cell').first();
  if (!onPhone()) {
    await first.hover();
    await turn(page).click();
    await first.hover();
    await expect(first.locator('.mover.on')).toHaveCount(1);
    await turn(page).hover();
    await expect(page.locator('.mover')).toHaveCount(0);
  } else await turn(page).click();
  const begun = page.waitForResponse((r) => r.url().endsWith('/api/evolutions') && r.request().method() === 'POST');
  await words(page, 'Begin').click();
  expect((await (await begun).json()).moving).toBe(true);
  await expect(turn(page)).toBeChecked();
});

test('the image pointed at moves, one at a time, and comes back to rest', async ({ page }) => {
  await begin(page, true);
  await expect(moving(page)).toHaveCount(0);
  if (onPhone()) return; // a finger only opens an image
  await look(page, 3).hover();
  await expect(look(page, 3).locator('.mover.on')).toHaveCount(1);
  expect(await changes(page)).toBe(true);
  await look(page, 6).hover();
  await expect(look(page, 6).locator('.mover.on')).toHaveCount(1);
  await expect(moving(page)).toHaveCount(1);
  await turn(page).hover();
  await expect(page.locator('.mover')).toHaveCount(0);
  // and with the keyboard
  await look(page, 1).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(moving(page)).toHaveCount(1);
});

test('the opened image moves until it is held still', async ({ page }) => {
  await begin(page, true);
  await look(page, 5).click();
  await expect(moving(page)).toHaveCount(1);
  expect(await changes(page)).toBe(true);
  await noSideways(page);
  const first = page.url();
  await page.keyboard.press('ArrowRight');
  await expect(page).not.toHaveURL(first);
  await expect(moving(page)).toHaveCount(1);
  await words(page, 'Hold still').click();
  await expect(page.locator('.mover')).toHaveCount(0);
  await page.keyboard.press('ArrowRight'); // the one before is there now. It was asked for this one and those that follow
  await expect(page).toHaveURL(first);
  await expect(words(page, 'Let it move')).toBeVisible();
  await expect(page.locator('.mover')).toHaveCount(0);
  await words(page, 'Let it move').click();
  await expect(moving(page)).toHaveCount(1);
  await act(page, 'Inside');
  await expect(page.locator('.formula')).toContainText(/\(motion\s+\((wander|breathe|beat) /);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cell.heart')).toHaveCount(0);
});

test('a still evolution is as it always was, until it is made to move, and back', async ({ page }) => {
  await begin(page, false);
  const shapes = (): Promise<string[]> => page.locator('.look').evaluateAll((all) => all.map((b) => (b as HTMLElement).style.borderRadius));
  const before = await shapes();
  await look(page, 5).click();
  await expect(page.locator('.cell.heart')).toBeVisible();
  await expect(words(page, 'Hold still')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.mover')).toHaveCount(0);
  const saved = () => page.waitForResponse((r) => r.request().method() === 'PATCH');
  await Promise.all([saved(), turn(page).click()]);
  await page.reload();
  await expect(turn(page)).toBeChecked();
  expect(await shapes()).toEqual(before);
  await look(page, 5).click();
  await expect(moving(page)).toHaveCount(1);
  await page.keyboard.press('Escape');
  await Promise.all([saved(), turn(page).click()]);
  await expect(page.locator('.mover')).toHaveCount(0);
  await page.reload();
  await expect(turn(page)).not.toBeChecked();
  expect(await shapes()).toEqual(before);
});

test('the motion is kept with the form or the colours, where there is one', async ({ page }) => {
  await begin(page, false);
  await words(page, 'Choose image 2').click();
  await expect(words(page, 'Keep the form')).toBeVisible();
  await expect(words(page, 'Keep the motion')).toHaveCount(0);
  await words(page, 'Choose image 2').click();
  await turn(page).click();
  await expect(turn(page)).toBeChecked();
  await words(page, 'Choose image 2').click();
  await noSideways(page);
  for (const part of ['form', 'motion', 'colours']) await words(page, `Keep the ${part}`).click();
  await expect(words(page, 'Keep the form')).toHaveAttribute('aria-pressed', 'false');
  const asked = page.waitForResponse('**/breed');
  await words(page, 'Breed this one').click();
  const { generation } = await (await asked).json();
  expect(generation.keep.sort()).toEqual(['colour', 'motion']);
  expect(new Set(generation.images.map((i: { motion: object }) => JSON.stringify(i.motion))).size).toBe(1);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
});

test.describe('where the device asks for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });
  test('nothing moves until one asks', async ({ page }) => {
    await begin(page, true);
    await look(page, 3).hover();
    await page.waitForTimeout(1000);
    await expect(page.locator('.mover')).toHaveCount(0);
    await look(page, 3).click();
    await expect(words(page, 'Let it move')).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(page.locator('.mover')).toHaveCount(0);
    await words(page, 'Let it move').click();
    await expect(moving(page)).toHaveCount(1);
  });
});

test.describe('in French', () => {
  test.use({ locale: 'fr-FR' });
  test('motion is said in French', async ({ page }) => {
    await page.goto('/new');
    await expect(page.locator('.pool .cell')).toHaveCount(12);
    await turn(page, 'Images en mouvement').click();
    await noSideways(page);
    await words(page, 'Commencer').click();
    await expect(page.getByRole('region', { name: 'Génération 1' }).locator('.cell')).toHaveCount(12);
    await words(page, 'Regarder l’image 2 de près').click();
    await words(page, 'Immobiliser').click();
    await expect(words(page, 'Laisser bouger')).toBeVisible();
    await noSideways(page);
  });
});
