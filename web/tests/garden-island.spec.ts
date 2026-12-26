// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island in someone's garden: what they keep grows on it, where Imogene proposes or where they choose.
import type { Browser, Page } from '@playwright/test';
import { expect, keeper, noSideways, test, words } from './watched';

const ashore = (page: Page) => page.getByRole('link', { name: 'Go ashore' });
const card = (page: Page) => page.getByRole('dialog');
const open = async (page: Page, path = '/garden/island'): Promise<void> => {
  await page.goto(path);
  await expect(page.locator('.sea canvas')).toBeVisible({ timeout: 45_000 });
};

test('the island is a side of the garden, and wild until an image is kept', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden');
  await page.getByRole('banner').getByRole('link', { name: 'Island', exact: true }).click();
  await expect(page.getByText('This island still grows wild')).toBeVisible({ timeout: 45_000 });
  await noSideways(page);
  await ashore(page).click();
  await expect(page).toHaveURL(/garden\/island\/ashore$/);
  // how to move is shown for the hand that holds it: keys, or fingers
  for (const move of [/to walk/, /look around/]) await expect(page.getByText(move).filter({ visible: true })).toHaveCount(1);
  await noSideways(page);
  await page.getByRole('link', { name: 'Back to my garden' }).click();
  await expect(ashore(page)).toBeVisible();
  await page.getByRole('link', { name: 'Kept', exact: true }).click();
  await expect(page.locator('.sea')).toHaveCount(0);
});

test('a kept image is put on the island, and is still there on return', async ({ page }) => {
  const [image] = await keeper(page, 'Low tide', 'Old moss');
  await page.goto(`/keep/${image}`);
  await page.getByRole('link', { name: 'Put it on the island' }).click();
  await expect(card(page).getByRole('heading', { level: 2 })).toHaveText('Low tide', { timeout: 45_000 });
  await expect(card(page).getByText(/^On the island: /)).toBeVisible(); // proposed without being asked
  const free = card(page).locator('.homes [aria-pressed=false]').last();
  const place = (await free.textContent())!;
  const home = words(card(page), place);
  await free.click();
  await expect(home).toHaveAttribute('aria-pressed', 'true');
  await expect(card(page).getByText(/^On the island: /)).toContainText(place);
  await noSideways(page);
  await page.reload();
  await expect(home).toHaveAttribute('aria-pressed', 'true', { timeout: 45_000 });
});

test('what is chosen is not undone by an answer that comes late', async ({ page }) => {
  const [image] = await keeper(page, 'Low tide');
  let asked = 0; // while Imogene is worked on, a screen asks for everything twice
  await page.route('**/api/island', async (route) => {
    const late = ++asked > 1;
    const response = await route.fetch();
    if (late) await new Promise((done) => setTimeout(done, 4000));
    await route.fulfill({ response });
  });
  await page.goto(`/garden/island?image=${image}`);
  const free = card(page).locator('.homes [aria-pressed=false]').last();
  const place = (await free.textContent({ timeout: 45_000 }))!;
  await free.click();
  await expect(words(card(page), place)).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(5000);
  await expect(words(card(page), place)).toHaveAttribute('aria-pressed', 'true');
});

test('before anything is kept, a thing that is touched wears another of Imogene’s own', async ({ page }) => {
  await keeper(page);
  await open(page, '/garden/island?place=sky');
  const title = card(page).getByRole('heading', { level: 2 });
  await expect(title).toHaveText('Grown with the island');
  await expect(card(page).locator('.wardrobe button')).toHaveCount(17);
  await card(page).getByRole('button', { name: 'Violet marble' }).click();
  await expect(title).toHaveText('Violet marble');
  await noSideways(page);
  await page.reload();
  await expect(title).toHaveText('Violet marble', { timeout: 45_000 });
  await expect(card(page).getByRole('button', { name: 'Violet marble' })).toHaveAttribute('aria-pressed', 'true');
  await words(page, 'As Imogene proposed').click();
  await expect(title).toHaveText('Grown with the island');
  await expect(card(page).getByRole('link', { name: 'Make one from a photo' })).toBeVisible();
  await card(page).getByRole('link', { name: 'New evolution' }).click();
  await expect(page.getByRole('heading', { name: 'What will it grow from?' })).toBeVisible();
});

test('a thing that is touched wears another image, and goes back to what was proposed', async ({ page }) => {
  await keeper(page, 'Low tide', 'Old moss', 'Red maze');
  await open(page);
  const { width, height } = page.viewportSize()!;
  await page.mouse.click(width / 2, height * 0.45);
  const title = card(page).getByRole('heading', { level: 2 });
  await expect(title).toBeInViewport();
  await expect(words(page, 'Close')).toBeInViewport();
  await expect(page).toHaveURL(/place=[a-z]+$/);
  const before = (await title.textContent())!;
  const other = card(page).locator('.wardrobe [aria-pressed=false]').first();
  const name = (await other.textContent())!;
  await other.click();
  await expect(title).toHaveText(name);
  await words(page, 'As Imogene proposed').click();
  await expect(title).toHaveText(before);
  await expect(words(page, 'As Imogene proposed')).toHaveCount(0);
  await card(page).getByText('Formula').click();
  await expect(card(page).locator('.formula')).toContainText('(');
  await words(page, 'Close').click();
  await expect(card(page)).toHaveCount(0);
  await expect(ashore(page)).toBeVisible();
});

test('a card closes with Escape, and the person stays ashore', async ({ page }) => {
  await keeper(page, 'Low tide');
  await open(page, '/garden/island/ashore?place=sky');
  await expect(card(page).getByText('The sky', { exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(card(page)).toHaveCount(0);
  await expect(page).toHaveURL(/garden\/island\/ashore$/);
});

const reshape = (page: Page) => page.getByRole('link', { name: 'Reshape my island', exact: true });
const by = (page: Page, name: string) => card(page).getByRole('group', { name });
const maps = (page: Page) => by(page, 'By chance').locator('.map');
/** What is saved, and what is seen. */
const saved = async (page: Page) => (await page.request.get('/api/island')).json();
const land = (page: Page) => page.locator('.sea canvas').getAttribute('data-land');
/** Until the land that was asked for is there. */
const risen = async (page: Page): Promise<void> => {
  await expect(page.locator('.isle.rising')).toHaveCount(0, { timeout: 45_000 });
  await expect(page.locator('.sea canvas')).toHaveCount(1);
};
test('on another land only what the person placed is left', async ({ page }) => {
  await keeper(page, 'Low tide', 'Old moss');
  const { free } = await saved(page);
  await page.request.put('/api/island/sky', { data: { kept: free[0] } });
  await page.goto('/garden/island/reshape?seed=7');
  await risen(page);
  await words(card(page), 'Make it my island').click();
  await expect(card(page)).toHaveCount(0);
  for (const k of await (await page.request.get('/api/kept')).json()) {
    await page.goto(`/garden/island?image=${k.id}`);
    await expect(card(page).getByText(k.kept === free[0] ? 'On the island: The sky' : 'Not on the island yet', { exact: true })).toBeVisible({ timeout: 45_000 });
  }
});

const side = async (page: Page, name: string): Promise<void> => {
  const tab = card(page).locator('.sides').getByRole('button', { name });
  if (await tab.isVisible()) await tab.click(); // a phone has room for one row
};

test('another land is seen by chance, left behind, then made one’s own, and is there on return', async ({ page }) => {
  await keeper(page);
  await open(page);
  const before = await saved(page);
  await reshape(page).click();
  await expect(page).toHaveURL(/garden\/island\/reshape$/);
  await expect(words(card(page), 'Now')).toHaveAttribute('aria-pressed', 'true');
  await expect(by(page, 'From an image')).toHaveCount(0); // nothing was kept yet
  await expect(words(card(page), 'Make it my island')).toHaveCount(0);
  await words(card(page), 'Another').click();
  await risen(page);
  await expect(words(card(page), 'Try 1')).toHaveAttribute('aria-pressed', 'true');
  await words(card(page), 'Another').click();
  await risen(page);
  await expect(maps(page)).toHaveCount(3);
  await expect(words(card(page), 'Make it my island')).toBeInViewport();
  await noSideways(page);
  await page.keyboard.press('Escape');
  await risen(page);
  await expect(ashore(page)).toBeVisible();
  expect(await saved(page)).toEqual(before);

  await reshape(page).click();
  await words(card(page), 'Another').click();
  await risen(page);
  const seed = Number(new URL(page.url()).searchParams.get('seed'));
  await page.reload(); // what is tried is in the address
  await expect(words(card(page), 'Try 1')).toHaveAttribute('aria-pressed', 'true', { timeout: 45_000 });
  await risen(page);
  const seen = await land(page);
  await words(card(page), 'Make it my island').click();
  await expect(card(page)).toHaveCount(0);
  await expect(ashore(page)).toBeVisible();
  expect((await saved(page)).land).toEqual({ seed });
  await page.reload();
  await risen(page);
  expect(await land(page)).toBe(seen);
});

test('an image gives its form to the island, which keeps its climate and what was put on it', async ({ page }) => {
  const [image] = await keeper(page, 'Low tide', 'Old moss');
  await page.request.put('/api/island/sky', { data: { own: 'shell' } });
  const before = await saved(page);
  await page.goto(`/keep/${image}`);
  await page.getByRole('link', { name: 'Reshape my island with it' }).click();
  await risen(page);
  await expect(by(page, 'From an image').getByRole('button', { name: 'Low tide' })).toHaveAttribute('aria-pressed', 'true');
  await expect(words(card(page), 'Make it my island')).toBeInViewport();
  await noSideways(page);
  await by(page, 'From an image').getByRole('button', { name: 'Old moss' }).click();
  await risen(page);
  await words(card(page), 'Make it my island').click();
  await expect(card(page)).toHaveCount(0);
  const after = await saved(page);
  expect(after.worn).toEqual(before.worn);
  expect(after.land.seed).toBe(before.land.seed);
  expect(Buffer.from(after.land.relief, 'base64')).toHaveLength(128 * 128);
  // then by chance again: the image is forgotten
  await reshape(page).click();
  await side(page, 'By chance');
  await words(card(page), 'Another').click();
  await risen(page);
  await words(card(page), 'Make it my island').click();
  await expect(card(page)).toHaveCount(0);
  expect((await saved(page)).land.relief).toBeUndefined();
});

/** The land that someone gets from a filter kept on a photo of theirs, all of one colour on each side. */
async function fromPhoto(browser: Browser, colours: [string, string]): Promise<string> {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } });
  const page = await context.newPage();
  await keeper(page);
  await page.goto('/about');
  const picture = await page.evaluate(([a, b]) => {
    const c = Object.assign(document.createElement('canvas'), { width: 90, height: 60 });
    const g = c.getContext('2d')!;
    g.fillStyle = a!;
    g.fillRect(0, 0, 90, 60);
    g.fillStyle = b!;
    g.fillRect(45, 0, 45, 60);
    return c.toDataURL('image/png').split(',')[1]!;
  }, colours);
  const send = async (method: 'post' | 'put', path: string, data: object) => (await page.request[method](`/api${path}`, { data })).json();
  const { id } = await (await page.request.post('/api/photos', { multipart: { file: { name: 'mine.png', mimeType: 'image/png', buffer: Buffer.from(picture, 'base64') } } })).json();
  const asked = { origin: 'photo', photos: [id], seed: 5 };
  const { images } = await send('post', '/first', asked);
  const at = images.findIndex((i: { formula: string }) => /\bphoto\b/.test(i.formula));
  const { generation } = await send('post', '/evolutions', { ...asked, shown: [at], aside: {} });
  const image = generation.images[at].id;
  await send('put', '/kept', { image, name: 'Tabby' });
  await page.goto(`/garden/island/reshape?from=${image}`);
  await risen(page);
  await expect(card(page).getByText('your photo stays private')).toBeVisible();
  await words(card(page), 'Make it my island').click();
  await expect(card(page)).toHaveCount(0);
  const { relief } = (await saved(page)).land;
  await context.close();
  return relief;
}

test('a private photo gives nothing of itself to the land: two photos through one filter make the same one', async ({ browser }) => {
  const [one, other] = await Promise.all([fromPhoto(browser, ['#000000', '#ffffff']), fromPhoto(browser, ['#ffffff', '#202020'])]);
  expect(one).toBe(other);
  expect(new Set(Buffer.from(one, 'base64')).size).toBeGreaterThan(9);
});

test('the island speaks French', async ({ page }) => {
  await keeper(page, 'Marée basse');
  await open(page);
  await words(page, 'Français').click();
  await expect(page.getByRole('link', { name: 'Débarquer' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Île', exact: true })).toHaveAttribute('aria-current', 'page');
});

test('whoever has no account is asked to open one', async ({ page }) => {
  await page.goto('/garden/island');
  await expect(page.getByRole('heading', { name: 'Keep it in a garden of your own' })).toBeVisible();
});
