// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The gene library, and the playground where an image, its formula and its tree change together.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { act, acts, expect, keeper, noSideways, test, words } from './watched';

const GENES = Object.keys(JSON.parse(readFileSync('../genome/imogene_genome/genes.json', 'utf8')).genes);

const formula = (page: Page) => page.getByLabel('Formula', { exact: true }).and(page.locator('textarea'));
/** What is written, on one line. The field is hidden on a phone while the tree is shown. */
const written = async (page: Page): Promise<string> => (await formula(page).inputValue()).replace(/\s+/g, ' ');
const twig = (page: Page, name: string) => page.getByRole('group', { name: 'Tree' }).getByRole('button', { name, exact: true });
const fit = (page: Page, name: string) => page.locator('.fits').getByRole('button', { name, exact: true });

async function play(page: Page): Promise<void> {
  await page.goto('/playground');
  await expect(twig(page, 'shell')).toBeVisible();
}

/** On a phone, one sees either the tree or the formula. */
async function show(page: Page, what: 'Tree' | 'Formula'): Promise<void> {
  if (test.info().project.name === 'phone') await words(page, what).click();
}

/** Waits until the server has the last change. */
const saved = (page: Page) => page.waitForResponse((r) => r.url().endsWith('/api/playground') && r.request().method() === 'PUT');

test('every gene is in the library, and one is taken to the playground as it was set', async ({ page }) => {
  await page.goto('/new');
  await page.getByRole('link', { name: 'Genes' }).click();
  await expect(page.locator('.sample').first()).toBeVisible();
  const shown = await page.locator('.sample').allInnerTexts();
  expect(shown.length).toBeGreaterThan(60);
  for (const gene of shown) expect(GENES).toContain(gene.trim());
  await noSideways(page);
  await page.getByRole('link', { name: 'reef', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'reef' })).toBeInViewport();
  await noSideways(page);
  await page.getByRole('slider', { name: 'Fineness' }).fill('7');
  await expect(page.locator('.open .formula')).toContainText(/ 7 \d+\)/);
  await words(page, 'Open in the playground').click();
  await expect(twig(page, 'reef')).toBeVisible();
  expect(await written(page)).toMatch(/\(reef \(noise 1.2 9\) \S+ 7 \d+\)/);
  // the address of a gene leads to it
  await page.goto('/genes/swirl');
  await expect(page.getByRole('heading', { name: 'swirl' })).toBeVisible();
});

test('choices, repeats and names have their pages, their cards and their place in the playground', async ({ page }) => {
  await page.goto('/genes');
  await page.getByRole('link', { name: '>', exact: true }).click();
  await expect(page.getByRole('heading', { name: '>', exact: true })).toBeInViewport();
  await page.reload(); // its address leads to it
  await expect(page.getByRole('heading', { name: '>', exact: true })).toBeVisible();
  await page.goto('/genes/repeat');
  await expect(page.getByRole('slider', { name: 'How many times' })).toBeVisible();
  await noSideways(page);
  await words(page, 'Open in the playground').click();
  await twig(page, 'repeat').click();
  // what is offered around a value may give it a name
  await twig(page, 'noise').first().click();
  await words(page, 'Put around it').click();
  await fit(page, 'with').click();
  await expect.poll(() => written(page)).toMatch(/\(with \(.*\bit\b.*\) \(noise /);
  await expect(page.locator('.mistake')).toHaveCount(0);
});

test('an image is changed piece by piece, undone, and still there on return', async ({ page }) => {
  await play(page);
  await expect(words(page, 'Undo')).toBeDisabled();
  expect(await page.context().cookies()).toEqual([]); // looking leaves no trace
  const start = await written(page);
  await twig(page, 'shell').click();
  await Promise.all([saved(page), page.getByRole('slider', { name: 'Arms' }).fill('5')]);
  await expect.poll(() => written(page)).toContain('(shell 2.6 24 5)');
  await fit(page, 'cells').click();
  await expect(twig(page, 'cells')).toBeVisible();
  await expect(twig(page, 'shell')).toHaveCount(0);
  await words(page, 'Put around it').click();
  await fit(page, 'ridge').click();
  await expect.poll(() => written(page)).toMatch(/\(ridge \(cells /);
  await expect(page.locator('.picked-part h2')).toHaveText('ridge');
  await noSideways(page);
  const before = await written(page);
  await words(page, 'Take it away').click(); // which waits until the server has read the last change
  await expect.poll(() => written(page)).not.toContain('ridge');
  await words(page, 'Undo').click();
  await expect.poll(() => written(page)).toBe(before);
  await page.reload();
  await expect(twig(page, 'ridge')).toBeVisible();
  expect(await written(page)).toBe(before);
  for (let n = 0; n < 3; n++) {
    const now = await written(page);
    await words(page, 'Undo').click();
    await expect.poll(() => written(page)).not.toBe(now);
  }
  expect(await written(page)).toBe(start);
  await expect(words(page, 'Undo')).toBeDisabled();
});

test('a colour is chosen by eye', async ({ page }) => {
  await play(page);
  await twig(page, 'coral').click();
  await page.getByLabel('Colour').fill('#008080');
  await expect.poll(() => written(page)).toContain('midnightblue teal peachpuff');
  await expect(twig(page, 'teal')).toBeVisible();
});

test('a formula is written, a mistake is explained and put right', async ({ page }) => {
  await play(page);
  await show(page, 'Formula');
  await Promise.all([saved(page), formula(page).fill('(free (grey (rigde x)))')]);
  const status = page.locator('.written [role=status]');
  await expect(status).toContainText('rigde');
  await expect(words(page, 'Breed from it')).toBeDisabled();
  // what cannot be read is kept as well
  await page.reload();
  await expect(formula(page)).toBeVisible();
  await expect(formula(page)).toHaveValue('(free (grey (rigde x)))');
  await words(page, 'Use « ridge »').click();
  await expect(status).toBeEmpty();
  await expect(words(page, 'Breed from it')).toBeEnabled();
  // the caret chooses the part it is in
  await formula(page).evaluate((e: HTMLTextAreaElement) => {
    e.focus();
    const at = e.value.indexOf('ridge') + 2;
    e.setSelectionRange(at, at);
  });
  await expect(page.locator('.picked-part h2')).toHaveText('ridge');
  await noSideways(page);
});

test('one breeds from what was written, and goes on from an image of the brood', async ({ page }) => {
  await play(page);
  await words(page, 'Breed from it').click();
  // what was written is the first generation, and its brood the second
  const brood = page.getByRole('region', { name: 'Generation 2' });
  await expect(brood.locator('.cell')).toHaveCount(12);
  await words(page, 'Look closer at image 3').click();
  await act(page, 'Inside');
  const seen = (await page.locator('.formula').innerText()).replace(/\s+/g, ' ');
  await act(page, 'Change', 'Edit its formula');
  await expect(page).toHaveURL(/playground$/);
  await expect.poll(() => written(page)).toBe(seen);
});

test('one keeps what was written', async ({ page }) => {
  await play(page);
  await words(page, 'Keep').click();
  await expect(page).toHaveURL(/keep/);
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toBeVisible();
  await expect(acts(page, 'Keep')).toBeVisible();
  // until something is bred from it, it is not an evolution of the garden
  expect(await page.evaluate(async () => (await fetch('/api/evolutions')).json())).toEqual([]);
  await noSideways(page);
});

test('a photo of one’s own is put in a formula', async ({ page }) => {
  await keeper(page);
  await play(page);
  await show(page, 'Formula');
  await formula(page).fill('(free (saturate (look photo) 1.5))');
  const input = page.locator('.playground input[type=file]');
  await expect(input).toHaveCount(1);
  const change = page.waitForRequest((r) => r.method() === 'PUT' && !!r.postDataJSON().photos?.[0]);
  await input.setInputFiles('public/sample.jpg');
  await change;
  await expect(words(page, 'Breed from it')).toBeEnabled();
});

const LONG = '(image (form (ridge (shell 4.957 10.686 1))) (light (relief form 0.35 0.736)) (colour (palette form teal coral linen)))';

test('a formula is laid out as it is typed, wherever one writes', async ({ page }) => {
  for (const where of ['playground', 'start']) {
    if (where === 'playground') {
      await play(page);
      await show(page, 'Formula');
    } else {
      await page.goto('/new');
      await words(page, 'A formula').click();
    }
    const field = formula(page);
    await field.fill('');
    await field.pressSequentially(LONG, { delay: 15 }); // faster than anyone types
    const text = await field.inputValue();
    expect(text.replace(/\s+/g, ' ')).toBe(LONG);
    expect(text).toMatch(/^\(image\n  \(form/);
    // every line is seen whole, and the letters lie over their tones
    const lines = await page.locator('.editor').evaluate((e) => {
      const pre = e.querySelector('pre')!;
      return [pre.textContent!.trimEnd() === e.querySelector('textarea')!.value, Math.round(pre.getBoundingClientRect().height - 2 * parseFloat(getComputedStyle(pre).paddingTop)) / parseFloat(getComputedStyle(pre).lineHeight)] as const;
    });
    expect(lines[0]).toBe(true);
    expect(lines[1]).toBeLessThanOrEqual(text.split('\n').length + 1);
    // the caret stays where one writes
    await field.evaluate((e: HTMLTextAreaElement) => {
      const at = e.value.indexOf('teal');
      e.setSelectionRange(at, at + 4);
    });
    await page.keyboard.type('gold');
    expect((await written(page))).toContain('palette form gold coral linen');
    await noSideways(page);
  }
  // the field never covers the way on
  const begin = words(page, 'Begin');
  await expect(begin).toBeEnabled();
  expect(await begin.evaluate((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  })).toBe(true);
});

test('a formula saved on one line is laid out on return, and the keyboard undoes', async ({ page }) => {
  await play(page);
  const start = await written(page);
  await page.evaluate((text) => fetch('/api/playground', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) }), LONG);
  await page.reload();
  await expect.poll(() => formula(page).inputValue()).toMatch(/^\(image\n  \(form/);
  await show(page, 'Formula');
  await formula(page).focus();
  await page.keyboard.press('ControlOrMeta+z');
  await expect.poll(() => written(page)).toBe(start);
});
