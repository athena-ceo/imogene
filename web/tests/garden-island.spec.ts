// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island in someone's garden: what they keep grows on it, where Imogene proposes or where they choose.
import type { Page } from '@playwright/test';
import { expect, noSideways, test, words } from './watched';

/** Someone with an account who has kept images by these names. */
async function keeper(page: Page, ...names: string[]): Promise<string[]> {
  const send = async (method: 'post' | 'put', path: string, data: object) => (await page.request[method](`/api${path}`, { data })).json();
  await send('post', '/account', { name: 'Ana', email: `ana-${crypto.randomUUID()}@example.com`, password: 'correct horse' });
  if (!names.length) return [];
  const { seed } = await send('post', '/first', { origin: 'chance' });
  const { generation } = await send('post', '/evolutions', { origin: 'chance', seed, shown: names.map((_, i) => i), aside: {} });
  const images = generation.images.slice(0, names.length).map((i: { id: string }) => i.id);
  for (const [i, image] of images.entries()) await send('put', '/kept', { image, name: names[i] });
  return images;
}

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

test('before anything is kept, a thing that is touched wears another of Imogene’s own', async ({ page }) => {
  await keeper(page);
  await open(page, '/garden/island?place=sky');
  const title = card(page).getByRole('heading', { level: 2 });
  await expect(title).toHaveText('Fair weather');
  await expect(card(page).locator('.wardrobe button')).toHaveCount(17);
  await card(page).getByRole('button', { name: 'Violet marble' }).click();
  await expect(title).toHaveText('Violet marble');
  await noSideways(page);
  await page.reload();
  await expect(title).toHaveText('Violet marble', { timeout: 45_000 });
  await expect(card(page).getByRole('button', { name: 'Violet marble' })).toHaveAttribute('aria-pressed', 'true');
  await words(page, 'As Imogene proposed').click();
  await expect(title).toHaveText('Fair weather');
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
