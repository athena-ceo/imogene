// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A formula tells what each of its words does, and one button goes back the way one came (Harley, 2026-12-29).
import type { Locator, Page } from '@playwright/test';
import { act, acts, back, expect, keeper, noSideways, test, words } from './watched';

const card = (page: Page) => page.getByRole('dialog');
const word = (page: Page, text: string | RegExp) => page.locator('.formula [data-word]').filter({ hasText: text }).first();
const onPhone = (): boolean => test.info().project.name === 'phone';
const whole = async (page: Page, what: Locator): Promise<void> => {
  const [box, view] = [(await what.boundingBox())!, page.viewportSize()!];
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height + 1);
};
/** Rest on a word, or touch it. */
async function ask(page: Page, text: string | RegExp): Promise<void> {
  if (onPhone()) await word(page, text).tap();
  else {
    await page.mouse.move(1, 1);
    await word(page, text).hover();
  }
  await expect(word(page, text)).toHaveClass(/told/);
  await expect(card(page)).toHaveCount(1);
  await whole(page, card(page));
}

const FORMULA = '(image (form (add (veins 2.5 41) 0.25)) (light 0.9) (colour (palette form darkred #(0.98 0.02 0.01) steelblue)))';
/** An image that was written by hand, looked at closely with its formula. */
async function opened(page: Page): Promise<void> {
  await keeper(page);
  const asked = { origin: 'formula', formula: FORMULA };
  const { seed } = await (await page.request.post('/api/first', { data: asked })).json();
  const { id, stem } = await (await page.request.post('/api/evolutions', { data: { ...asked, seed, shown: [0], aside: {} } })).json();
  await page.goto(`/evolution/${id}?generation=${stem[0].id}`);
  await words(page, 'Look closer at image 1').click();
  await act(page, 'Inside');
  await expect(page.locator('.formula')).toContainText('veins');
}

test('each word of a formula shows what it does there', async ({ page }) => {
  await opened(page);
  await ask(page, /^veins$/);
  await expect(card(page).getByRole('heading')).toHaveText('veins');
  await expect(card(page).getByRole('img')).toBeVisible();
  await expect(card(page).getByRole('link', { name: 'Open in the gene library' })).toBeVisible();
  // what goes in, and what comes out
  await ask(page, /^palette$/);
  await expect(card(page).locator('.given .seen')).toHaveCount(4);
  // numbers, in their gene, and by themselves
  await ask(page, /^2\.5$/);
  await expect(card(page)).toContainText('Scale, in veins.');
  await expect(card(page).locator('.tries figure')).toHaveCount(3);
  await expect(card(page).locator('[aria-current]')).toHaveText('Here');
  await ask(page, /^0\.25$/);
  await expect(card(page)).toContainText('The same value everywhere');
  // colours, by name and by their three numbers
  await ask(page, /^darkred$/);
  await expect(card(page)).toContainText('Red 55%, green 0%, blue 0%.');
  await ask(page, /^#\(/);
  await expect(card(page)).toContainText('Red 98%, green 2%, blue 1%: close to red.');
  await expect(card(page).locator('.gives .seen')).toHaveCSS('background-color', /^(rgb\(250, 5, 3\)|color)/);
  await ask(page, /^light$/);
  await expect(card(page)).toContainText('The light that falls on the form.');
  await expect(card(page).getByRole('link')).toHaveCount(0);
  await noSideways(page);
  // it is closed without leaving the image
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
  await expect(page.locator('.cell.heart')).toHaveCount(1);
});

test('a card waits for the mouse to rest, lets it come in, and goes when it leaves', async ({ page }) => {
  await opened(page);
  if (onPhone()) {
    // a finger opens it, and closes it with its cross or anywhere else
    await ask(page, /^veins$/);
    await words(card(page), 'Close').tap();
    await expect(card(page)).toHaveCount(0);
    await ask(page, /^form$/);
    await page.locator('.formula').tap({ position: { x: 300, y: 5 } });
    return expect(card(page)).toHaveCount(0);
  }
  await word(page, /^veins$/).hover();
  await page.mouse.move(1, 1); // only passing
  await page.waitForTimeout(700);
  await expect(card(page)).toHaveCount(0);
  await ask(page, /^veins$/);
  await card(page).hover();
  await page.waitForTimeout(700);
  await expect(card(page)).toHaveCount(1);
  await page.mouse.move(1, 1);
  await expect(card(page)).toHaveCount(0);
});

test('a formula is read with the keyboard too', async ({ page }) => {
  await opened(page);
  await acts(page, 'Inside').focus();
  await word(page, /^image$/).evaluate((e: HTMLElement) => e.focus());
  await page.keyboard.press('ArrowRight');
  await expect(word(page, /^form$/)).toBeFocused();
  await expect(card(page).getByRole('heading')).toHaveText('form');
  for (const _ of ['add', 'veins']) await page.keyboard.press('ArrowRight');
  await expect(card(page).getByRole('heading')).toHaveText('veins');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/genes\/veins$/);
});

test('a gene opens in the library, and one comes back to the formula as it was', async ({ page }) => {
  await opened(page);
  const image = page.url();
  if (onPhone()) {
    await ask(page, /^veins$/);
    await card(page).getByRole('link', { name: 'Open in the gene library' }).tap();
  } else await word(page, /^veins$/).click();
  await expect(page).toHaveURL(/\/genes\/veins$/);
  await expect(card(page)).toHaveCount(0);
  await noSideways(page);
  await back(page, 'Back to the image').click();
  await expect(page).toHaveURL(image);
  await expect(page.locator('.formula')).toContainText('veins');
  await noSideways(page);
});

test('one goes back page by page, and finds each as one left it', async ({ page }) => {
  await keeper(page);
  let asked = 0;
  page.on('request', (r) => void (r.url().endsWith('/api/first') && asked++));
  await page.goto('/new');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await page.waitForTimeout(500);
  expect(asked).toBeLessThanOrEqual(2); // twice at most, as React does while Imogene is being built
  await expect(back(page)).toHaveCount(0); // nothing is before it
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Choose image 2').click();
  await words(page, 'Choose image 3').click();
  await page.getByRole('textbox', { name: /change/i }).fill('calmer');
  await page.getByRole('textbox', { name: /change/i }).fill('');
  await words(page, 'Breed these 2').click();
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Look closer at image 4').click();
  await act(page, 'Family');
  await expect(page).toHaveURL(/tree=/);
  const before = asked;
  await back(page, 'Back to the image').click();
  await expect(page.locator('.cell.heart')).toHaveCount(1);
  await back(page, 'Back to generation 2').click();
  await expect(page.locator('.cell.heart')).toHaveCount(0);
  await back(page, 'Back to generation 1').click(); // once is enough
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await expect(page.locator('.cell.chosen')).toHaveCount(2);
  await back(page, 'Back to the first images').click();
  await expect(page).toHaveURL(/\/new$/);
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  expect(asked).toBe(before); // the same first images, not others
  // the browser's own button walks the same way
  for (const n of [1, 2]) {
    await page.goForward();
    await expect(page.getByRole('region', { name: `Generation ${n}` })).toBeVisible();
  }
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
});

test('a page is found again where it was scrolled to, and a new one opens at its top', async ({ page }) => {
  await page.goto('/genes');
  const gene = page.locator('main a[href*="/genes/"]').last();
  await gene.scrollIntoViewIfNeeded();
  const down = await page.evaluate(() => scrollY);
  expect(down).toBeGreaterThan(300);
  await gene.click();
  await expect(page).toHaveURL(/\/genes\/\w+$/);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await back(page, 'Back to the genes').click();
  await expect(page).toHaveURL(/\/genes$/);
  await expect.poll(() => page.evaluate((y) => Math.abs(scrollY - y), down)).toBeLessThan(60);
});

test('a page that is opened by its address alone still leads somewhere', async ({ page }) => {
  await page.goto('/genes/veins');
  await back(page, 'Back to the genes').click();
  await expect(page).toHaveURL(/\/genes$/);
  await expect(back(page)).toHaveCount(0);
  // an image that was written by hand grew in no evolution
  await keeper(page);
  await page.request.put('/api/playground', { data: { text: FORMULA, photos: [null, null], step: true } });
  const { image } = await (await page.request.post('/api/playground/keep')).json();
  await page.goto(`/keep/${image}`);
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeVisible();
  await back(page, 'Back to my garden').click();
  await expect(page).toHaveURL(/\/garden/);
});
