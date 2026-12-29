// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The warm pond: what drops in, what is put in, and an image that takes it in.
import type { Page } from '@playwright/test';
import { back, expect, keeper, noSideways, test, words } from './watched';

const SILK = '(at (cells 3 4) (warp here (noise 1.2 3) (noise 1.2 5)))';
const image = (form: string): string => `(image (form ${form}) (light 0.9) (colour (palette form maroon coral antiquewhite)))`;
const side = (page: Page) => page.locator('.pond-side');
const symbionts = (page: Page) => page.locator('.symbiont');

// they drift, and nothing can be touched for certain while it moves
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

/** An image that is written and kept, by the way the page itself goes. */
async function kept(page: Page, form: string, name: string): Promise<string> {
  const { request } = page;
  await request.put('/api/playground', { data: { text: image(form) } });
  const made = (await (await request.post('/api/playground/keep')).json()).image as string;
  expect((await request.put('/api/kept', { data: { image: made, name } })).ok()).toBe(true);
  return made;
}

test('an empty pond says so, and tells whose words its name comes from', async ({ page }) => {
  await page.goto('/genes');
  await page.getByRole('link', { name: 'Pond', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Still water' })).toBeVisible();
  await expect(symbionts(page)).toHaveCount(0);
  await words(page, 'The warm pond').click();
  await expect(page.getByRole('dialog')).toContainText('some warm little pond');
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Read the letter' })).toHaveAttribute('href', /DCP-LETT-7471/);
  await words(page, 'Close').click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await noSideways(page);
  // nor is there anything to choose for a new evolution
  await page.goto('/new');
  await expect(page.locator('.start .cell').first()).toBeVisible();
  await expect(page.getByRole('group', { name: 'From the pond' })).toHaveCount(0);
});

test('a part that comes back in several evolutions drops in, and an image takes it in', async ({ page }) => {
  await keeper(page);
  for (const [form, name] of [[SILK, 'One'], [`(max ${SILK} (seeds 9 137 0.2))`, 'Two'], [`(add ${SILK} (veins 3 4))`, 'Three']] as const) await kept(page, form, name);
  const host = await kept(page, '(shell 2.6 24 3)', 'Teal shell');
  // the page itself judges what is worth keeping, and plain tiles are not
  if (process.env.IMAGES === 'off') await page.request.post('/api/pond/stirring', { data: { formulas: [SILK] } });
  await page.goto('/pond');
  const first = symbionts(page).filter({ hasText: 'new' }).first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(side(page)).toContainText('you chose 3 images that have it, in 3 evolutions. It now lives in 3 images.');
  // and nobody has to look for it, on a phone either
  await expect(side(page).getByRole('heading').first()).toBeInViewport({ ratio: 1 });
  await expect(side(page).locator('.formula')).toContainText('warp');
  await expect(page.locator('.host')).toHaveCount(3);
  await noSideways(page);
  // its words have their cards, as everywhere
  await side(page).locator('.formula').getByRole('button', { name: 'cells' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.meaning')).toBeVisible();
  await page.keyboard.press('Escape');
  // the page is found again by its address
  await page.reload();
  await expect(words(side(page), 'Put it in an image')).toBeVisible();
  await words(side(page), 'Put it in an image').click();
  await expect(side(page)).toContainText('Which image shall take it in?');
  await words(side(page), 'Teal shell').click();
  await expect(side(page)).toContainText('“Teal shell” itself is not changed.');
  await noSideways(page);
  await words(side(page), 'Keep this one').click();
  await expect(page).toHaveURL(/\/keep\//);
  const made = page.url().split('/').at(-1)!;
  const family = await (await page.request.get(`/api/images/${made}/family`)).json();
  expect(family.images[0].parents).toEqual([host]);
  expect(family.images[0].formula).toContain('(warp here');
  await words(page, 'Keep it').click();
  await expect(page.getByText('It is in your garden.')).toBeVisible();
  await back(page, 'Back to the pond').click();
  await expect(side(page)).toContainText('It now lives in 4 images');
});

test('a part is put in from the playground, opened there again, and taken out', async ({ page }) => {
  await page.goto('/playground');
  await words(page, 'Put it in the pond').click();
  await page.getByRole('link', { name: 'It is in the pond. See it there' }).click();
  await expect(side(page)).toContainText('You put it in. It lives in none of your images yet.');
  await words(side(page), 'Put it in an image').click();
  await expect(side(page)).toContainText('Keep an image first');
  await words(side(page), 'Not now').click();
  await words(side(page), 'Open in the playground').click();
  await expect(page.locator('.twig').first()).toBeVisible();
  await page.getByRole('link', { name: 'Pond', exact: true }).click();
  await symbionts(page).click();
  await words(side(page), 'Take it out of the pond').click();
  await words(side(page), 'Take it out? The images keep theirs').click();
  await expect(page.getByRole('heading', { name: 'Still water' })).toBeVisible();
  // what needs the image around it is not offered
  await page.goto('/playground');
  await page.locator('.twig').filter({ hasText: '0.4' }).getByRole('button').click();
  await expect(page.locator('.fits .sample').first()).toBeVisible();
  await expect(words(page, 'Put it in the pond')).toHaveCount(0);
});

test('a new evolution takes in as many as one says, and begins with what was shown', async ({ page }) => {
  await page.request.post('/api/pond', { data: { text: image(SILK), path: '0.0' } });
  await page.goto('/new');
  const share = page.getByRole('group', { name: 'From the pond' });
  await expect(words(share, 'A few')).toHaveAttribute('aria-pressed', 'true');
  const [answer] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/first') && r.request().postDataJSON().pond === 'many'), words(share, 'Many').click()]);
  const first = await answer.json();
  await expect(words(page, 'Begin')).toBeEnabled();
  await noSideways(page);
  const [begun] = await Promise.all([page.waitForResponse((r) => r.url().endsWith('/api/evolutions') && r.request().method() === 'POST'), words(page, 'Begin').click()]);
  const formulas = (images: { formula: string }[]) => images.map((i) => i.formula);
  expect(formulas((await begun.json()).generation.images)).toEqual(formulas(first.images));
  expect(formulas(first.images).filter((f) => f.includes('(warp here (noise 1.2 3) (noise 1.2 5))')).length).toBeGreaterThan(3);
});
