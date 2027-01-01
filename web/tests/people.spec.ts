// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Looking after the people.
import type { Browser, Page } from '@playwright/test';
import { command, expect, noSideways, part, test, words } from './watched';

const PASSWORD = 'correct horse';
test.use({ baseURL: 'http://localhost:3075', permissions: ['clipboard-read', 'clipboard-write'] });

let people = 0;
const address = (): string => `${test.info().project.name}-${test.info().workerIndex}-${++people}@example.com`;

/** Open the garden of whoever has just come in. */
async function openGarden(page: Page, email: string): Promise<void> {
  await page.getByRole('link', { name: 'Sign in' }).click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada');
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await words(page, 'Open my garden').click();
  await expect(page.getByText('Nothing grows here yet.')).toBeVisible();
}

async function admin(page: Page): Promise<void> {
  const email = address();
  await page.goto('/');
  await openGarden(page, email);
  await expect(page.getByRole('link', { name: 'People' })).toHaveCount(0);
  command('people', 'admin', email);
  await page.reload();
  await page.getByRole('link', { name: 'People' }).click();
  await expect(page.getByText('you', { exact: true })).toBeVisible();
}

/** Someone else, on a computer of their own. */
const stranger = async (browser: Browser): Promise<Page> => (await browser.newContext({ baseURL: 'http://localhost:3075', viewport: test.info().project.use.viewport })).newPage();

test('what Imogene is and the ideas behind it are for everyone to read', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'What is Imogene?' }).click();
  await expect(page.getByRole('heading', { name: 'Everything here evolves, and you steer it' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'How to use it' })).toHaveCount(2);
  await noSideways(page);
  await page.getByRole('link', { name: 'Ideas behind it' }).click();
  await expect(page.getByRole('heading', { name: 'What is evolution?' })).toBeVisible();
  await expect(page.locator('.principles dt')).toHaveText(['Variation', 'Reproduction with changes', 'Fitness', 'A target that moves']);
  await expect(page.locator('.principles dd')).toHaveCount(8);
  await expect(page.getByRole('link', { name: /^Genetic Programming:/ })).toHaveAttribute('href', /mitpress/);
  await expect(page.getByRole('heading', { name: 'You are the environment' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'The same formula, drawn as a tree' })).toBeVisible();
  await noSideways(page);
  await expect(page.getByRole('link', { name: 'The Chemical Basis of Morphogenesis' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Karl Sims' })).toHaveAttribute('href', 'https://www.karlsims.com/');
  await expect(page.getByRole('link', { name: 'Connection Machine' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Genetic Images' })).toHaveAttribute('href', /karlsims.*genetic-images/);
  await page.getByRole('link', { name: 'What it is' }).click();
  await expect(page.getByRole('heading', { name: 'Everything here evolves, and you steer it' })).toBeVisible();
});

test('the contents of a long page lead to its parts, and say which one is being read', async ({ page }) => {
  const contents = page.getByRole('navigation', { name: 'Contents' });
  const parts = contents.getByRole('link');
  const bar = contents.getByRole('button');
  const top = (name: string) => page.getByRole('heading', { name, exact: true }).evaluate((h) => h.getBoundingClientRect().top);
  const begins = (name: string) => expect.poll(async () => Math.round((await top(name)) / 100), { message: name }).toBeLessThanOrEqual(1);
  const reading = contents.locator('[aria-current]');
  for (const [width, height, beside] of [[1440, 900, true], [1000, 700, false], [390, 844, false]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/about');
    await expect(contents).toHaveCount(0);
    await page.getByRole('link', { name: 'Ideas behind it' }).click();
    // every part of the page is there, in its order
    await expect(page.locator('main h2')).not.toHaveCount(0);
    const titles = await page.locator('main h2').allTextContents();
    await expect(contents.locator('li')).toHaveText(titles);
    await expect(bar).toBeVisible({ visible: !beside });
    await expect(parts).toHaveCount(beside ? titles.length : 0);
    if (!beside) await bar.click();
    await expect(parts).toHaveCount(titles.length);
    await parts.filter({ hasText: 'Body plans' }).click();
    await begins('Body plans');
    expect(await top('Body plans'), 'nothing covers the heading').toBeGreaterThanOrEqual(beside ? 0 : await bar.evaluate((b) => b.getBoundingClientRect().bottom));
    await expect(contents).toBeInViewport();
    await expect(reading).toHaveText('Body plans');
    if (!beside) {
      await expect(parts).toHaveCount(0);
      await expect(bar).toContainText('Body plans');
      await bar.click();
      await page.keyboard.press('Escape');
      await expect(parts).toHaveCount(0);
      await bar.click();
      const list = (await contents.locator('ol').boundingBox())!;
      await page.mouse.click(width / 2, list.y + list.height + 3); // the page still shows under the list, above the way
      await expect(parts).toHaveCount(0);
    }
    await noSideways(page);
    // the last part is never higher than the foot of the page, and is the one being read there
    await page.keyboard.press('End');
    await expect(reading).toHaveText(titles.at(-1)!);
    // going from part to part is no page of its own
    await page.goBack();
    await expect(page).toHaveURL(/about$/);
  }
  // the address of a part opens there
  await page.goto('/ideas#reefs');
  await begins('Living reefs');
  await expect(reading).toHaveText('Living reefs');
  // and whoever has read on from there finds the page as it was left
  await page.mouse.move(200, 400);
  await page.evaluate(() => scrollTo(0, 3000));
  await expect(reading).not.toHaveText('Living reefs');
  await page.evaluate(() => document.querySelector<HTMLElement>('.tabs a')!.click()); // the tabs are above, out of sight
  await expect(page).toHaveURL(/about$/);
  await page.goBack();
  await expect.poll(() => page.evaluate(() => Math.round(scrollY / 20))).toBe(150);
});

test('a frame never grows with the image drawn to fit it', async ({ page }) => {
  // Safari lets a frame of fixed proportions grow with what is in it, and Chrome does so when nothing is cut off
  const grown = () =>
    page.evaluate(() => {
      const frames = [...document.querySelectorAll<HTMLElement>('.organism, .shot')];
      const before = frames.map((f) => f.offsetHeight);
      for (const f of frames) {
        f.style.overflow = 'visible';
        f.querySelector('canvas')!.height += 3000;
      }
      return { frames: frames.length, grown: frames.filter((f, i) => f.offsetHeight !== before[i]).length };
    });
  for (const [address, frames] of [['/garden/island', 1], ['/about', 4], ['/ideas', 10]] as const) {
    await page.goto(address);
    await expect(page.locator('.organism canvas, .shot canvas')).toHaveCount(frames);
    expect(await grown(), address).toEqual({ frames, grown: 0 });
  }
});

test('an admin sees who came, suspends them, lets them back in and removes them', async ({ page, browser }) => {
  await admin(page);
  const email = address();
  const mei = await stranger(browser);
  await mei.goto('/');
  await openGarden(mei, email);
  await page.reload();
  const row = page.getByRole('listitem').filter({ hasText: email });
  await expect(row).toContainText(`${email}, joined`);
  await noSideways(page);
  // the longest header there is: every link, in French
  await words(page, 'Français').click();
  await part(page, 'Images').click();
  await expect(page.getByRole('link', { name: 'Personnes' })).toBeInViewport({ ratio: 1 });
  await expect(words(page, 'English')).toBeInViewport({ ratio: 1 });
  await noSideways(page);
  await words(page, 'English').click();
  await page.getByRole('link', { name: 'People' }).click();

  await row.getByRole('button', { name: 'Suspend' }).click();
  await expect(row).toContainText('suspended');
  await mei.goto('/garden');
  await words(mei, 'I already have one').click();
  await mei.getByRole('textbox', { name: 'E-mail' }).fill(email);
  await mei.getByLabel('Password').fill(PASSWORD);
  await words(mei, 'Sign in').click();
  await expect(mei.getByRole('alert')).toHaveText('This garden is closed for now.');
  await row.getByRole('button', { name: 'Let back in' }).click();
  await expect(row).toContainText('joined');
  await words(mei, 'Sign in').click();
  await expect(mei.getByRole('heading', { name: 'Welcome back Ada' })).toBeVisible();

  await row.getByRole('button', { name: 'Remove' }).click();
  await row.getByRole('button', { name: 'Remove, with everything they made?' }).click();
  await expect(row).toHaveCount(0);
  await mei.goto('/garden');
  await expect(mei.getByRole('heading', { name: 'Open your garden' })).toBeVisible();
});

test('a lost password is replaced by a link, and one leaves with everything', async ({ page, browser }) => {
  await admin(page);
  const [email, fresh] = [address(), 'battery staple'];
  const ada = await stranger(browser);
  await ada.goto('/');
  await openGarden(ada, email);
  await page.reload();
  const row = page.getByRole('listitem').filter({ hasText: email });
  await row.getByRole('button', { name: 'New password' }).click();
  await expect(page.getByText('Send it to Ada. It works once, for a day.')).toBeVisible();
  await words(page, 'Français').click();
  await expect(page.getByText('Envoyez-le à Ada. Il sert une seule fois, pendant un jour.')).toBeVisible();
  await words(page, 'English').click();
  const link = await page.locator('.link output').innerText();
  await words(page, 'Copy').click();
  await expect(words(page, 'Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(link);
  await noSideways(page);

  await ada.goto('/garden');
  await words(ada, 'Sign out').click();
  await ada.getByRole('link', { name: 'Sign in' }).click();
  await words(ada, 'I already have one').click();
  await expect(ada.getByRole('link', { name: 'help@example.com' })).toHaveAttribute('href', 'mailto:help@example.com');
  await ada.goto(link);
  await expect(ada.getByText(`For ${email}`)).toBeVisible();
  await noSideways(ada);
  await ada.getByLabel('New password').fill('7 chars');
  await words(ada, 'Open my garden').click();
  await expect(ada.getByRole('alert')).toHaveText('The password needs at least 8 characters.');
  await ada.getByLabel('New password').fill(fresh);
  await words(ada, 'Open my garden').click();
  await expect(ada.getByRole('heading', { name: 'Welcome back Ada' })).toBeVisible();
  expect(new URL(ada.url()).search).toBe('');
  await ada.goto(link);
  await expect(ada.getByRole('alert')).toHaveText('This link no longer works. Ask for a new one.');

  await ada.goto('/garden');
  await words(ada, 'Delete my account').click();
  const dialog = ada.getByRole('dialog', { name: 'Delete your account?' });
  await expect(dialog).toContainText('Your 0 evolutions, 0 kept images, 0 photos, 0 creatures and 0 portraits go with it.');
  await dialog.getByRole('button', { name: 'Stay' }).click();
  await expect(dialog).toHaveCount(0);
  await words(ada, 'Delete my account').click();
  await dialog.getByLabel('Password').fill(PASSWORD);
  await words(dialog, 'Delete it all').click();
  await expect(dialog.getByRole('alert')).toHaveText('This isn’t your password.');
  await noSideways(ada);
  // the field is as wide as what holds it, eye included
  expect(await dialog.evaluate((d) => d.querySelector('.secret')!.clientWidth - d.querySelector('.secret label')!.clientWidth)).toBeLessThanOrEqual(1);
  await dialog.getByLabel('Password').fill(fresh);
  await words(dialog, 'Delete it all').click();
  await expect(ada.getByRole('link', { name: 'Grow your first image' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('you', { exact: true })).toBeVisible();
  await expect(row).toHaveCount(0);
  // whoever looks after the people is not offered to leave
  await part(page, 'Images').click();
  await expect(words(page, 'Sign out')).toBeVisible();
  await expect(words(page, 'Delete my account')).toHaveCount(0);
});
