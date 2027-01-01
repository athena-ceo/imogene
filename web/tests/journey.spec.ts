// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The way from a first image to an island of one's own: where Imogene opens, its menu, and what a kept image could become.
import { ALL_FIRST } from '../src/creatures/tally';
import type { Page } from '@playwright/test';
import { act, acts, back, bud, called, expect, keeper, menu, noSideways, part, test, way, words } from './watched';

const onPhone = (): boolean => test.info().project.name === 'phone';
const step = (page: Page, name: string | RegExp) => page.getByRole('main').getByRole('link', { name, exact: true });
const offers = (page: Page) => page.getByRole('region', { name: 'What could it become?' });

/** Nothing of the menu, nor what leads onward, hides what is at the end of a page. */
async function endSeen(page: Page, last: ReturnType<Page['locator']>): Promise<void> {
  await expect(async () => {
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const [end, bar] = [await last.boundingBox(), onPhone() ? await way(page).boundingBox() : null];
    expect(end!.y + end!.height).toBeLessThanOrEqual((bar?.y ?? page.viewportSize()!.height) + 1);
  }).toPass({ timeout: 15_000 }); // what is above may still be taking its place
}

test('a newcomer sees the whole way, and every part of it opens', async ({ page }) => {
  await page.goto('/');
  await expect(step(page, /^Grow your first image/)).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('main').getByRole('region')).toHaveCount(5);
  for (const name of ['Images', 'Creatures', 'Island', 'Life', 'Album']) await expect(bud(page, name).getByRole('link').first()).toBeVisible();
  await expect(way(page)).toHaveCount(0); // the page is the way itself
  await noSideways(page);
  await step(page, /^Grow your first image/).click();
  await expect(page).toHaveURL(/new$/);
  await expect(way(page).getByRole('link')).toHaveText(['Images', 'Creatures', 'Island', 'Life', 'Album']);
  await expect(part(page, 'Images')).toHaveAttribute('aria-current', 'page');
  await noSideways(page);
  await page.getByRole('link', { name: 'Imogene', exact: true }).click();
  await expect(step(page, /^Grow your first image/)).toBeVisible();
});

test('whoever has just arrived is told what Imogene is, until an image is theirs', async ({ page }) => {
  await page.goto('/');
  const what = step(page, 'What is Imogene?');
  await expect(what).toBeInViewport({ ratio: 1 });
  // it hides no part of the way
  const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!;
  await expect(async () => {
    const w = await box(what);
    for (const o of await page.locator('.ways .organ').all()) {
      const b = await box(o);
      expect(w.x + w.width <= b.x || b.x + b.width <= w.x || w.y + w.height <= b.y || b.y + b.height <= w.y).toBe(true);
    }
  }).toPass();
  await noSideways(page);
  await words(page, 'Français').click();
  await expect(step(page, 'Qu’est-ce qu’Imogene ?')).toBeInViewport({ ratio: 1 });
  await noSideways(page);
  await words(page, 'English').click();
  await what.click();
  await expect(page.getByRole('heading', { name: 'Everything here evolves, and you steer it' })).toBeInViewport();
  await back(page, 'Back to the opening page').click();
  await expect(what).toBeVisible();
  await keeper(page, 'Low tide');
  await page.reload();
  await expect(bud(page, 'Images')).toContainText('1 image kept');
  await expect(what).toHaveCount(0);
});

test('a visitor goes on from the images they grew, and is asked for an account by the rest', async ({ page }) => {
  await page.goto('/new');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  const grown = page.url();
  await page.goto('/');
  await step(page, 'Choose an image to keep').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  expect(new URL(page.url()).pathname).toBe(new URL(grown).pathname);
  for (const name of ['Island', 'Life', 'Creatures', 'Album']) {
    await part(page, name).click();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(part(page, name)).toHaveAttribute('aria-current', 'page');
    await noSideways(page);
  }
  await part(page, 'Images').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
});

test('the way grows with what one makes, one step after the other', async ({ page }) => {
  test.slow(); // it goes through the menagerie and the island
  await keeper(page, 'Low tide');
  await page.goto('/');
  await expect(bud(page, 'Images')).toContainText('1 image kept');
  await expect(bud(page, 'Creatures')).toContainText(`${ALL_FIRST} are waiting for a skin`);

  await step(page, 'Dress a creature in an image').click();
  await expect(offers(page).getByRole('button')).toHaveCount(2);
  await noSideways(page);
  const who = (await offers(page).getByRole('button').first().innerText()).trim().replace('’s skin', '');
  await offers(page).getByRole('button').first().click();
  await called(page, who);
  await act(page, 'Change', 'Its skin');
  await expect(menu(page).getByText('Wears “Low tide”')).toBeVisible();

  await page.goto('/');
  await expect(bud(page, 'Creatures')).toContainText(`${who} wears Low tide`);
  await step(page, 'Shape your island with an image').click();
  await expect(page).toHaveURL(/reshape\?from=/);
  await words(page.getByRole('dialog') as unknown as Page, 'Make it my island').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  await page.getByRole('link', { name: 'Imogene', exact: true }).click();
  await expect(bud(page, 'Island')).toContainText('In the shape you gave it');
  await expect(step(page, 'Bring your island to life')).toBeInViewport({ ratio: 1 });
  // its own portrait, and its own island, take the place of the pictures of what there will be
  for (const name of ['Creatures', 'Island']) await expect(bud(page, name).locator('img')).toHaveAttribute('src', /^(data|blob):/);
  await noSideways(page);
  await step(page, 'Bring your island to life').click();
  const told = page.waitForResponse('**/api/life/landings');
  await words(page.getByRole('dialog') as unknown as Page, 'Put them ashore').click();
  await told;
  await expect(way(page).locator('.leg.alive')).toHaveCount(4);
  await page.getByRole('link', { name: 'Imogene', exact: true }).click();
  await expect(bud(page, 'Life')).toContainText('Your creatures live there');
  await expect(step(page, 'Grow another image')).toBeInViewport({ ratio: 1 });
  await bud(page, 'Images').getByRole('link').first().click();
  await expect(page.getByRole('link', { name: 'Kept', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(way(page).locator('.leg.alive')).toHaveCount(4);
});

test('an image is offered other lives as soon as it is kept, and the menu knows it', async ({ page }) => {
  await keeper(page);
  await page.goto('/new');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await words(page, 'Begin').click();
  await words(page, 'Look closer at image 2').click();
  await words(page, 'Larger, to keep or share it').click();
  await expect(acts(page, 'Keep')).toBeEnabled();
  await expect(offers(page)).toHaveCount(0);
  // on a phone the image is over the menu
  await expect(page.locator('header .leg.alive')).toHaveCount(0);
  await act(page, 'Keep');
  await expect(offers(page).getByRole('button')).toHaveCount(2);
  await expect(offers(page).locator('.organ.grew')).toHaveCount(3);
  await expect(page.locator('header .leg.alive')).toHaveCount(1);
  await noSideways(page);
});

test('everything about images is side by side, and the menu hides nothing', async ({ page }) => {
  await keeper(page, 'Low tide', 'Old moss');
  await page.goto('/garden');
  for (const [name, address] of [['Kept', /kept$/], ['Genes', /genes$/], ['Playground', /playground$/], ['Evolutions', /garden$/]] as const) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page).toHaveURL(address);
    await expect(page.getByRole('link', { name, exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(part(page, 'Images')).toHaveAttribute('aria-current', 'page');
    await noSideways(page);
  }
  await page.goto('/genes');
  await expect(page.locator('.sample').first()).toBeVisible();
  await endSeen(page, page.locator('.sample').last());
  await page.getByRole('link', { name: 'New evolution' }).click();
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await expect(words(page, 'Begin')).toBeInViewport({ ratio: 1 });
  await endSeen(page, page.locator('.pool .cell').last());
});

test.describe('in French', () => {
  test.use({ locale: 'fr-FR' });
  test('the way is said in French', async ({ page }) => {
    await keeper(page, 'Marée basse');
    await page.goto('/');
    await expect(page.getByRole('main').getByRole('region').locator('b')).toHaveText(['Images', 'Créatures', 'Île', 'Vie', 'Album']);
    await expect(bud(page, 'Album')).toContainText('Les portraits de vos créatures y prendront place');
    await noSideways(page);
    await step(page, 'Habiller une créature d’une image').click();
    await expect(page.getByRole('region', { name: 'Que pourrait-elle devenir ?' }).getByRole('button', { name: /^La peau de/ })).toHaveCount(2);
    await expect(way(page).getByRole('link')).toHaveText(['Images', 'Créatures', 'Île', 'Vie', 'Album']);
    await noSideways(page);
  });
});
