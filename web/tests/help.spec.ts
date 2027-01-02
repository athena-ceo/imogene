// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Every page has the guide at hand: what it says of that page, in its own words.
import type { Page } from '@playwright/test';
import { expect, keeper, noSideways, test, words } from './watched';

const ask = (page: Page) => words(page, 'Guide to this page');
const help = (page: Page) => page.getByRole('dialog', { name: 'Guide to this page' });
const told = (page: Page) => help(page).locator('h3 + p');
const step = (page: Page, name: string) => words(help(page), name);

test('the same question mark stands on every page, and tells of that page', async ({ page }) => {
  await keeper(page);
  const place = async () => {
    const { x, y } = (await ask(page).boundingBox())!;
    return [Math.round(x), Math.round(y)];
  };
  let first: number[] | undefined;
  for (const [address, title, opened] of [
    ['/', 'Imogene', 'Begin'],
    ['/new', 'Images', 'Begin'],
    ['/garden', 'Images', 'Come back to your garden'],
    ['/garden/kept', 'Images', 'Come back to your garden'],
    ['/genes', 'Images', 'Look closer'],
    ['/playground', 'Images', 'Look closer'],
    ['/pond', 'The warm pond', 'Look into the warm pond'],
    ['/garden/menagerie', 'Creatures', 'Meet them'],
    ['/garden/album', 'Creatures', 'Take their portrait'],
    ['/garden/island', 'Your island', 'Explore it'],
    ['/your-data', 'Imogene', 'Begin'],
  ] as const) {
    await page.goto(address);
    await expect(ask(page), address).toBeVisible();
    await expect(page.locator('main')).not.toBeEmpty();
    first ??= await place();
    await expect.poll(place, address).toEqual(first);
    await expect(help(page)).toBeHidden();
    await ask(page).click();
    await expect(help(page).getByRole('heading', { level: 2 }), address).toHaveText(title);
    await expect(step(page, opened), address).toHaveAttribute('aria-expanded', 'true');
    await expect(told(page)).toHaveCount(1);
    await expect(help(page)).toBeInViewport({ ratio: 1 });
    await noSideways(page);
  }
  // the guide itself needs none
  for (const address of ['/about', '/guide', '/ideas']) {
    await page.goto(address);
    await expect(page.locator('main h2').first()).toBeVisible();
    await expect(ask(page)).toHaveCount(0);
  }
});

test('the guide is read over the page, then closed, or followed to the right part', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden/menagerie');
  await words(page, 'Describe a creature').click(); // which Escape would close too
  const form = page.locator('form.speak');
  await expect(form).toBeVisible();
  await ask(page).click();
  await step(page, 'Breed them').click();
  await expect(step(page, 'Meet them')).toHaveAttribute('aria-expanded', 'false');
  await expect(told(page)).toHaveCount(1);
  const said = await told(page).textContent();
  // Escape closes what is read, and nothing of the page under it
  await page.keyboard.press('Escape');
  await expect(help(page)).toBeHidden();
  await expect(form).toBeVisible();
  // what one read last is still open
  await ask(page).click();
  await expect(told(page)).toHaveText(said!);
  await words(help(page), 'Close').click();
  await expect(help(page)).toBeHidden();
  // the same button opens and closes it, and so does a touch beside it
  await ask(page).click();
  await ask(page).click();
  await expect(help(page)).toBeHidden();
  await ask(page).click();
  await page.mouse.click(5, 90);
  await expect(help(page)).toBeHidden();

  const top = (id: string) => expect.poll(() => page.locator(`#${id}`).evaluate((e) => Math.round(e.getBoundingClientRect().top / 100))).toBeLessThanOrEqual(1);
  await ask(page).click();
  await help(page).getByRole('link', { name: 'Body plans' }).click();
  await expect(page).toHaveURL(/ideas#plans$/);
  await top('plans');
  await page.goBack();
  await expect(help(page)).toBeHidden();
  await ask(page).click();
  await help(page).getByRole('link', { name: 'Open the whole guide' }).click();
  await expect(page).toHaveURL(/guide#creatures$/);
  await top('creatures');
  // the same words in both places
  await expect(page.locator('.step p').filter({ hasText: said! })).toHaveCount(1);
});
