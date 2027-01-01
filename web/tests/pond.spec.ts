// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The warm pond: what drops in, what is put in, and an image that takes it in.
import type { Page } from '@playwright/test';
import { act, back, expect, keeper, menu, noSideways, test, words } from './watched';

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
  await expect(page.locator('.host')).toHaveCount(3);
  await noSideways(page);
  // its words have their cards, as everywhere
  await act(page, 'Inside');
  await expect(menu(page).locator('.formula')).toContainText('warp');
  await menu(page).locator('.formula').getByRole('button', { name: 'cells' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.meaning')).toBeVisible();
  await page.keyboard.press('Escape');
  // the page is found again by its address
  await page.reload();
  await act(page, 'Place', 'In an image');
  await expect(menu(page)).toContainText('Which image shall take it in?');
  await words(menu(page), 'Teal shell').click();
  await expect(menu(page)).toContainText('“Teal shell” itself is not changed.');
  await noSideways(page);
  await words(menu(page), 'Keep this one').click();
  await expect(page).toHaveURL(/\/keep\//);
  const made = page.url().split('/').at(-1)!;
  const family = await (await page.request.get(`/api/images/${made}/family`)).json();
  expect(family.images[0].parents).toEqual([host]);
  expect(family.images[0].formula).toContain('(warp here');
  await act(page, 'Keep');
  await expect(page.getByText('It is in your garden.')).toBeVisible();
  await back(page, 'Back to the pond').click();
  await expect(side(page)).toContainText('It now lives in 4 images');
});

test('a part is put in from the playground, opened there again, and taken out', async ({ page }) => {
  await page.goto('/playground');
  await words(page, 'Put it in the pond').click();
  await page.getByRole('link', { name: 'It is in the pond. See it there' }).click();
  await expect(side(page)).toContainText('You put it in. It lives in none of your images or animals yet.');
  await act(page, 'Place', 'In an image');
  await expect(menu(page)).toContainText('Keep an image first');
  await words(menu(page), 'Not now').click();
  await act(page, 'Change');
  await expect(page.locator('.twig').first()).toBeVisible();
  await page.getByRole('link', { name: 'Pond', exact: true }).click();
  await symbionts(page).click();
  await act(page, 'Let go');
  await expect(menu(page)).toContainText('Images and animals keep theirs.');
  await words(page, 'Remove').click();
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

const HUMPS = '(add 0.4 (mul 1.2 (wave (mul along 3))))';
const CALM = '(if (> danger 0.1) hurt tired)';
const putIn = async (page: Page, formula: string, urge = '') => {
  const answer = await page.request.post('/api/pond/living', { data: { urge, formula } });
  expect(answer.ok()).toBe(true);
};

test('a body shape is put in an animal, which has a child with it', async ({ page }) => {
  await keeper(page);
  await putIn(page, HUMPS);
  await page.goto('/pond');
  await expect(symbionts(page)).toHaveText('body shape'); // each says what it is
  await words(page, 'Three humps, body shape').click();
  await expect(side(page)).toContainText('You put it in. It lives in none of your images or animals yet.');
  await expect(side(page)).toContainText('From head to tail, it swells three times.');
  await expect(side(page)).toContainText('In an image: every rise of the image becomes three waves.');
  await act(page, 'Inside');
  await menu(page).locator('.formula').getByRole('button', { name: 'along' }).click();
  await expect(menu(page).getByRole('status')).toContainText('Where it sits, from 0 in front to 1 at the back.');
  await act(page, 'Place', 'In an animal');
  await expect(menu(page)).toContainText('Which animal shall take it in?');
  await words(menu(page), 'Pip').click();
  await expect(menu(page)).toContainText('“Pip” itself is not changed.');
  await expect(menu(page).getByRole('img', { name: '“Pip” with Three humps' })).toBeVisible();
  await noSideways(page);
  await words(menu(page), 'Keep this one').click();
  await expect(page).toHaveURL(/\/garden\/menagerie\?creature=/);
  await act(page, 'Inside', 'Its genes');
  await expect(menu(page).getByText('How its body grows')).toBeVisible();
  const { creatures } = await (await page.request.get('/api/creatures')).json();
  const [pip, child] = ['Pip', undefined].map((founder) => creatures.find((c: { founder?: string }) => c.founder === founder));
  expect(child.parents).toEqual([pip.id]);
  expect(child.genes.outline).toEqual(['add', 0.4, ['mul', 1.2, ['wave', ['mul', 'along', 3]]]]);
  await back(page, 'Back to the pond').click();
  await expect(side(page)).toContainText('It now lives in 1 animal.');
  await expect(page.getByRole('link', { name: /, an animal it lives in$/ })).toHaveCount(1);
  // and the image that takes it in is another one
  await kept(page, '(shell 2.6 24 3)', 'Teal shell');
  await act(page, 'Place', 'In an image');
  await words(menu(page), 'Teal shell').click();
  await words(menu(page), 'Keep this one').click();
  await expect(page).toHaveURL(/\/keep\//);
});

test('a behaviour is put in an animal, is read on its card, and goes back into the pond from there', async ({ page }) => {
  await keeper(page);
  await putIn(page, CALM, 'rest');
  await page.goto('/pond');
  await words(page, 'Rests when hurt, behaviour').click();
  await expect(side(page)).toContainText('If the danger is more than 0.1, its pain sets its urge to rest; otherwise, its tiredness sets its urge to rest.');
  await expect(side(page)).toContainText('In an image: where one of its patterns is strong, a second one shows. Elsewhere, a third.');
  await act(page, 'Place', 'In an animal');
  await words(menu(page), 'Prowler').click();
  await expect(menu(page)).toContainText('It looks the same: a behaviour only shows in what it does, once it is on the island.');
  await words(menu(page), 'Keep this one').click();
  await expect(page).toHaveURL(/\/garden\/menagerie\?creature=/); // the pond's own menu has an « Inside » too
  await act(page, 'Inside', 'Its mind');
  await expect(menu(page)).toContainText('its pain sets its urge to rest');
  await act(page, 'Place', 'A part of it, in the pond');
  await words(menu(page), 'Put it in the pond').click();
  await menu(page).getByRole('link', { name: 'It is in the pond. See it there' }).click();
  await expect(symbionts(page)).toHaveCount(1); // the same one
  await expect(side(page)).toContainText('It now lives in 1 animal.');
});

test('a full pond keeps each sort together, and one comes closer to a group', async ({ page }) => {
  await keeper(page);
  for (let k = 0; k < 11; k++) await putIn(page, `(add 0.4 (mul ${(0.6 + k / 10).toFixed(1)} (wave (mul along ${(k % 4) + 1}))))`);
  for (let k = 0; k < 8; k++) await putIn(page, `(add ${['hunger', 'age', 'tired', 'food'][k % 4]} (mul ${k > 3 ? 'prey' : 'company'} 0.5))`, 'eat');
  await page.goto('/pond');
  await expect(page.getByRole('heading', { name: '19 symbionts' })).toBeVisible();
  await expect(symbionts(page)).toHaveCount(19);
  await noSideways(page);
  await words(page, '8 behaviours').click();
  await expect(symbionts(page)).toHaveCount(8);
  await expect(page.getByRole('heading', { name: '8 behaviours' })).toBeVisible();
  const names = await symbionts(page).evaluateAll((all) => all.map((e) => e.getAttribute('title')));
  expect(new Set(names).size).toBe(8);
  await symbionts(page).nth(2).click();
  await expect(side(page).getByRole('heading').first()).toHaveText(names[2]!);
  const which = page.getByRole('group', { name: 'Which sort' });
  await expect(words(which, 'Behaviours')).toHaveAttribute('aria-pressed', 'true');
  await words(which, 'Body shapes').click();
  await expect(symbionts(page)).toHaveCount(11);
  await words(which, 'All').click();
  await expect(symbionts(page)).toHaveCount(19);
});
