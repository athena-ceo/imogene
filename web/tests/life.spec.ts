// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Someone's creatures go to live on their island, and all that happens there is found again.
import type { Page } from '@playwright/test';
import type { Living } from '../src/ecosystem/near/living';
import type { View } from '../src/ecosystem/near/view';
import type { Visit } from '../src/ecosystem/near/visit';
import { expect, keeper, noSideways, part, test, words } from './watched';

declare const living: Pick<Living, 'chronicle' | 'pace' | 'tick' | 'follow'> & { view: View; visit: Visit | null };

const who = (page: Page) => page.getByRole('dialog');
const families = (page: Page) => page.getByRole('group', { name: 'Families' }).getByRole('button');
/** Down to one of the first family there still is. */
const meet = async (page: Page): Promise<void> => {
  await families(page).and(page.locator(':enabled')).first().click();
  await words(page, 'Go and see one').click();
};
const open = async (page: Page, path = '/garden/island/life'): Promise<void> => {
  await page.goto(path);
  await expect(page.locator('.sea canvas')).toBeVisible({ timeout: 45_000 });
};
const lives = async (page: Page, until: number): Promise<void> => {
  await page.evaluate(() => void (living.pace.above = 4000));
  await page.waitForFunction((n) => living.chronicle.now > n, until, { timeout: 45_000 });
};
/** What the server knows of it. */
const known = async (page: Page) => (await page.request.get('/api/life')).json();
/** What was lived is sent when one leaves, unless all of it was a moment before. */
const leave = async (page: Page): Promise<void> => {
  const last = await page.evaluate(() => Math.floor(living.chronicle.now / 1000) * 1000);
  await part(page, 'Island').click();
  await expect.poll(async () => (await known(page)).last?.tick ?? 0).toBeGreaterThanOrEqual(last);
};

test('creatures go ashore from the island, live there, and are found again where they were', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden/island');
  await page.getByRole('link', { name: 'Life on the island' }).click();
  await expect(who(page).getByRole('heading', { name: 'Who will live here?' })).toBeVisible({ timeout: 45_000 });
  await expect(who(page).locator('.choices button[aria-pressed]').filter({ hasText: 'Slither' })).toHaveAttribute('aria-pressed', 'true');
  await noSideways(page);
  const told = page.waitForResponse('**/api/life/landings');
  await words(who(page), 'Put them ashore').click();
  expect((await told).status()).toBe(204);
  await expect(families(page)).toHaveCount(6);
  await noSideways(page);
  await lives(page, 2500);
  await leave(page);
  const { landings, chapters, last } = await known(page);
  expect(landings).toHaveLength(6);
  expect(last.tick).toBe(chapters.at(-1).tick);
  expect(last.tick).toBeGreaterThanOrEqual(2000);
  await open(page);
  await expect(families(page)).toHaveCount(6);
  expect(await page.evaluate(() => living.chronicle.page(1000)!.census)).toEqual(chapters[0].page.census);
  await page.waitForFunction((n) => living.chronicle.now > n, last.tick);
  expect(await page.evaluate(() => living.tick)).toBeGreaterThanOrEqual(last.tick);
});

test('one more is sent from the menagerie, and joins those who are there', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect(families(page)).toHaveCount(6);
  await lives(page, 1000);
  await leave(page);
  await page.goto('/garden/menagerie?creature=Reverie');
  await page.getByRole('link', { name: 'Send it to the island' }).click();
  await expect(who(page).getByRole('heading', { name: 'Who else will come ashore?' })).toBeVisible({ timeout: 45_000 });
  await expect(who(page).locator('.choices button[aria-pressed=true]')).toHaveText(['Reverie', 'Grazes']);
  await words(who(page), 'Hunts').click();
  await words(who(page), 'Put them ashore').click();
  await expect(families(page)).toHaveCount(7);
  await expect(page).toHaveURL(/island\/life$/);
  await expect.poll(async () => (await known(page)).landings.map((l: { line: number }) => l.line)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('an animal is kept in the menagerie, with where it comes from', async ({ page }) => {
  test.slow();
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 7000);
  await page.evaluate(() => void (living.pace.above = 1));
  // down among them, until one is of a kind of its own
  const keep = page.getByRole('button', { name: 'Keep it in the menagerie' });
  const fold = page.locator('.fold');
  await meet(page);
  await expect(fold).toBeVisible({ timeout: 30_000 });
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  // on some islands every family stays as it came for a long time: life goes on until one has changed
  const changed = () =>
    page.evaluate(() => {
      const one = [...(living.visit?.seen.values() ?? [])].find(({ animal }) => living.visit!.kinds.get(animal.kind)?.of);
      if (one) living.follow(one.animal.id);
      return !!one;
    });
  for (let until = 9000; !(await changed()); until += 2000) {
    await words(page, 'Back up').click();
    await lives(page, until);
    await page.evaluate(() => void (living.pace.above = 1));
    await meet(page);
    await expect(fold).toBeVisible({ timeout: 30_000 });
  }
  // it is the one that is shown that is kept, even if another is followed at that very moment
  await expect(keep).toBeVisible();
  await keep.evaluate((button: HTMLButtonElement) => {
    const { seen } = living.visit!;
    const id = living.view.followed!;
    living.view.followed = [...seen.values()].find(({ animal }) => animal.kind !== seen.get(id)!.animal.kind)!.animal.id;
    button.click();
    living.follow(id);
  });
  await page.getByRole('link', { name: 'In your menagerie' }).click({ timeout: 30_000 });
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^Where \p{Lu}\p{Ll}+ [\p{Ll}-]+ comes from$/u, { timeout: 45_000 });
  const { creatures } = await (await page.request.get('/api/creatures')).json();
  const its = creatures.filter((c: { founder?: string }) => !c.founder);
  expect(its.filter((c: { kept: boolean }) => c.kept)).toHaveLength(1);
  expect(its.every((c: { parents: string[] }) => c.parents.length === 1)).toBe(true);
  // each wears the image its kind had there, which is one of the person's own from now on
  expect(its.every((c: { skin: { image?: string } }) => c.skin.image)).toBe(true);
});

test('another island ends the life on this one, which is said before', async ({ page }) => {
  await keeper(page);
  const warning = page.getByText('The life on your island will end with it.');
  await page.goto('/garden/island/reshape?seed=7');
  await expect(words(page, 'Make it my island')).toBeVisible({ timeout: 45_000 });
  await expect(warning).toHaveCount(0);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(6);
  await page.goto('/garden/island/reshape?seed=7');
  await expect(warning).toBeVisible({ timeout: 45_000 });
  await noSideways(page);
  await words(page, 'Make it my island').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(0);
});

test('when life went on differently on another screen, this one shows it as it stands', async ({ page, context, refusals }) => {
  refusals.push('409');
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(6);
  const { landings } = await known(page);
  await context.request.post('/api/life/landings', { data: { known: 6, landings: [{ ...landings[0], line: 1, at: 900 }] } });
  await words(page, 'Put others ashore').click();
  await who(page).locator('.choices button[aria-pressed]').filter({ hasText: 'Reverie' }).click();
  await words(who(page), 'Put them ashore').click();
  await expect.poll(() => page.evaluate(() => typeof living !== 'undefined' && living.chronicle.now)).toBeLessThan(900);
  await expect(families(page)).toHaveCount(6, { timeout: 45_000 });
  expect((await known(page)).landings).toHaveLength(7);
});
