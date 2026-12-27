// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Portraits of creatures, alone or with their family, and the album they go to.
import type { Page } from '@playwright/test';
import founders from '../src/creatures/founders.json' with { type: 'json' };
import { bud, expect, keeper, noSideways, part, test, way, words } from './watched';

const there = (page: Page) => expect(page.locator('.picture.there')).toBeVisible({ timeout: 45_000 });
const snapshot = async (page: Page): Promise<void> => {
  await words(page, 'Take a snapshot').click();
  await expect(page.getByRole('status').getByText('It is in your album.')).toBeVisible();
};
const hung = (page: Page) => page.locator('.hung').getByRole('link');

/** Someone with a family of creatures: two of the oldest, their young, and those it has with another. */
async function family(page: Page): Promise<Record<string, string>> {
  await keeper(page);
  const { skin: _, ...genes } = founders.find((f) => f.name === 'Pip')!.creature;
  const ids: Record<string, string> = {};
  for (const [name, ...parents] of [['Ada'], ['Bo'], ['Cy', 'Ada', 'Bo'], ['Di'], ['Eve', 'Cy', 'Di'], ['Flo', 'Cy', 'Di']] as [string, ...string[]][]) {
    const born = await page.request.post('/api/creatures', { data: { genes, name, skin: { own: 'Blue cells' }, parents: parents.map((p) => ids[p]), kept: true } });
    ids[name] = (await born.json()).id;
  }
  return ids;
}

test('a creature sits for its portrait, which goes to the album and stays there', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden/menagerie?creature=Slither');
  await page.getByRole('dialog').getByRole('link', { name: 'Take its portrait' }).click({ timeout: 45_000 });
  await there(page);
  await expect(page.getByRole('img', { name: 'Slither', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Who sits' })).toHaveCount(0); // it has no family yet
  await noSideways(page);
  await expect(way(page).locator('.leg.alive')).toHaveCount(0);
  await snapshot(page);
  await expect(way(page).locator('.leg.alive')).toHaveCount(1);
  await words(page, 'Another pose').click();
  await expect(page.getByText('It is in your album.')).toHaveCount(0); // this one is not
  await snapshot(page);
  await page.getByRole('link', { name: 'Open the album' }).click();
  await expect(hung(page)).toHaveCount(2);
  const picture = hung(page).locator('img').first();
  // two poses are two pictures
  const taken = await Promise.all((await hung(page).locator('img').all()).map(async (i) => (await page.request.get((await i.getAttribute('src'))!)).body()));
  expect(taken[0]!.equals(taken[1]!)).toBe(false);
  await expect.poll(() => picture.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1200, 1500]);
  await noSideways(page);
  await page.goto('/');
  await expect(bud(page, 'Album')).toContainText('2 portraits');
  await expect(bud(page, 'Album').locator('img')).toHaveAttribute('src', /api\/album\//);
});

test('a family sits together, and each of them alone', async ({ page }) => {
  const ids = await family(page);
  await page.goto(`/garden/descent?creature=${ids.Cy}`);
  await page.getByRole('link', { name: 'Family portrait' }).click({ timeout: 45_000 });
  await there(page);
  await expect(page.getByRole('img', { name: 'Cy and family' })).toBeVisible();
  const strip = page.getByRole('group', { name: 'Who sits' }).getByRole('button');
  await expect(strip).toHaveText(['Ada', 'Bo', 'Cy', 'Di', 'Eve', 'Flo']);
  await noSideways(page);
  await snapshot(page);
  await strip.getByText('Eve').click();
  await expect(page.getByRole('img', { name: 'Eve', exact: true })).toBeVisible();
  await expect(page.getByText('It is in your album.')).toHaveCount(0); // another portrait, which is not
  await words(page, 'With its family').click();
  await expect(page.getByRole('img', { name: 'Cy and family' })).toBeVisible();
  await words(page, 'Alone').click();
  await expect(page.getByRole('img', { name: 'Cy', exact: true })).toBeVisible();
  await page.reload();
  await there(page);
  await expect(page.getByRole('img', { name: 'Cy', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Where Cy comes from' }).click();
  await expect(page).toHaveURL(new RegExp(`descent\\?creature=${ids.Cy}`));
});

test('a portrait is opened from the album, downloaded and removed', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden');
  await part(page, 'Album').click();
  await expect(page.getByText('No portrait yet.')).toBeVisible();
  await page.getByRole('link', { name: 'Choose a creature' }).click();
  await expect(page).toHaveURL(/garden\/menagerie$/);
  for (const name of ['Pip', 'Dome']) {
    await page.goto(`/garden/portrait?creature=${name}`);
    await there(page);
    await snapshot(page);
  }
  await page.goto('/garden/album');
  await expect(hung(page)).toHaveCount(2);
  await page.getByRole('link', { name: 'Dome', exact: true }).click();
  const open = page.getByRole('dialog', { name: 'Dome' });
  await expect(open.getByRole('img', { name: 'Dome' })).toBeInViewport({ ratio: 1 });
  await expect(open.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
  await noSideways(page);
  const down = page.waitForEvent('download');
  await open.getByRole('link', { name: 'Download' }).click();
  expect((await down).suggestedFilename()).toBe('Dome.jpg');
  await page.keyboard.press('Escape');
  await expect(open).toHaveCount(0);
  await expect(page).toHaveURL(/album$/);
  await page.getByRole('link', { name: 'Dome', exact: true }).click();
  await words(page, 'Remove').click();
  await words(page, 'Remove it for good?').click();
  await expect(open).toHaveCount(0);
  await expect(hung(page)).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('link', { name: 'Pip', exact: true })).toBeVisible();
  await expect(hung(page)).toHaveCount(1);
});

test('an address that leads to no creature leads to the menagerie, and the album needs an account', async ({ page }) => {
  await page.goto('/garden/album');
  await expect(page.getByLabel('Password')).toBeVisible();
  await page.goto('/garden/portrait?creature=Pip');
  await expect(page.getByLabel('Password')).toBeVisible();
  await keeper(page);
  await page.goto('/garden/portrait?creature=nobody');
  await expect(page).toHaveURL(/garden\/menagerie$/, { timeout: 45_000 });
});

test.describe('in French', () => {
  test.use({ locale: 'fr-FR' });
  test('portraits and the album are in French, and nothing is cut', async ({ page }) => {
    const ids = await family(page);
    await page.goto(`/garden/portrait?creature=${ids.Cy}`);
    await there(page);
    await expect(page.getByRole('img', { name: 'Cy et les siens' })).toBeVisible();
    await noSideways(page);
    await words(page, 'Prendre un instantané').click();
    await page.getByRole('link', { name: 'Ouvrir l’album' }).click();
    await page.getByRole('link', { name: 'Cy et les siens' }).click();
    await expect(words(page, 'Supprimer')).toBeInViewport({ ratio: 1 });
    await noSideways(page);
  });
});
