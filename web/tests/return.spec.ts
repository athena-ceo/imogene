// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole round: a family's skin changes on the island, comes home as an image, has young there, and one goes back ashore.
import type { Page } from '@playwright/test';
import type { Living } from '../src/ecosystem/near/living';
import { bud, expect, keeper, noSideways, test, words } from './watched';

declare const living: Pick<Living, 'pace'>;

const families = (page: Page) => page.getByRole('group', { name: 'Families' }).getByRole('button');
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true });
const has = async (page: Page, what: string) => (await page.request.get(`/api/${what}`)).json();

/** Life goes on until the server knows that most of a family wears another image than the one it came in. */
async function changed(page: Page): Promise<void> {
  await page.waitForFunction(() => typeof living !== 'undefined');
  await page.evaluate(() => void (living.pace.above = 1000));
  await expect.poll(async () => !!(await has(page, 'journey')).changed, { timeout: 120_000 }).toBe(true);
}

test('a pattern comes home from the island, has young, and one of them goes back', async ({ page }) => {
  test.slow();
  await keeper(page, 'Low tide', 'Old moss');
  await page.goto('/garden/island/life');
  await words(page.getByRole('dialog') as unknown as Page, 'Put them ashore').click({ timeout: 45_000 });
  await expect(families(page)).toHaveCount(6);
  await changed(page);
  await link(page, 'Imogene').click();
  await expect(bud(page, 'Life')).toContainText(/skin has changed$/);
  await noSideways(page);
  await link(page, 'See what became of it').click();
  await expect(page.locator('.family .organ')).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('.family')).toContainText(/Its skin after \d+ generations/);
  await noSideways(page);

  await words(page, 'Bring this pattern home').click();
  await expect(page).toHaveURL(/\/garden\/return\/[\w-]+$/, { timeout: 45_000 });
  const title = page.getByRole('heading', { name: /has come home$/ });
  await expect(title).toBeVisible({ timeout: 45_000 });
  await expect(page.getByText(/^\d+ generations? ashore$/)).toBeVisible();
  const name = (await title.innerText()).replace(' has come home', '');
  expect((await has(page, 'kept')).map((k: { name: string }) => k.name)).toContain(name); // it is kept already
  await noSideways(page);

  const partners = page.getByRole('group', { name: 'Grow its young with…' }).getByRole('button');
  await expect(partners).toHaveText(['Nothing else', 'Old moss', 'Low tide']);
  await partners.filter({ hasText: 'Old moss' }).click();
  const young = page.getByRole('group', { name: `The young of ${name} and Old moss` }).getByRole('button');
  await expect(young).toHaveCount(6, { timeout: 45_000 });
  await noSideways(page);
  const evolutions = (await has(page, 'evolutions')).length;
  await young.nth(2).click();
  await expect(young.nth(2)).toHaveAttribute('aria-pressed', 'true');
  await words(page, 'Send it ashore').click();

  await expect(page.locator('.arrived')).toBeVisible({ timeout: 45_000 });
  await expect(families(page)).toHaveCount(7);
  await expect(page).toHaveURL(/island\/life$/);
  await noSideways(page);
  await expect.poll(async () => (await has(page, 'life')).landings.length).toBe(7);
  const { image } = (await has(page, 'life')).landings.at(-1).skin;
  expect((await has(page, 'kept')).map((k: { id: string }) => k.id)).toContain(image);
  expect(await has(page, 'evolutions')).toHaveLength(evolutions + 1);

  // the same young are found again, and are not grown twice
  await link(page, 'Send a different one').click();
  await expect(young).toHaveCount(6, { timeout: 45_000 });
  await link(page, 'Choose another partner').click();
  await expect(title).toBeVisible();

  await page.goto('/');
  await expect(bud(page, 'Images')).toContainText('1 pattern came home');
  // from there it is either another family that has changed, or the same pattern once more
  await expect(link(page, 'See what became of it').or(link(page, 'Meet the pattern again'))).toBeVisible();
  await expect(page.locator('.bead')).toBeAttached();
  await noSideways(page);
});

test('an image that never came home has no such page', async ({ page, refusals }) => {
  refusals.push('404');
  await keeper(page, 'Low tide');
  const [{ id }] = await has(page, 'kept');
  await page.goto(`/garden/return/${id}`);
  await expect(page.getByRole('alert')).toBeVisible();
});
