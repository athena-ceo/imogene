// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Playing without an account: what is open and what asks for one, and what whoever looks after Imogene sees of it, in numbers.
import type { Page } from '@playwright/test';
import { act, command, expect, menu, noSideways, test, words } from './watched';

test.use({ baseURL: 'http://localhost:3079' });
test.describe.configure({ mode: 'serial' });

const SIZES = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];
const everySize = async (page: Page, look: () => Promise<void>): Promise<void> => {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await look();
    await expect(() => noSideways(page)).toPass(); // once it has taken its new width
  }
  await page.setViewportSize(SIZES[0]!);
};
const cells = (page: Page) => page.locator('.pool .cell');

async function fill(page: Page, name: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('textbox', { name: 'E-mail' }).fill(`${name.toLowerCase()}@example.com`);
  await page.getByLabel('Password').fill('8 chars!');
}
/** The number beside a bar. */
const number = (page: Page, chart: string, row: string) => page.getByRole('region', { name: chart }).getByRole('row', { name: row }).getByRole('cell');

test('one plays, comes to what needs a garden, and opens one with everything in it', async ({ page, refusals }) => {
  await page.goto('/');
  await everySize(page, () => expect(page.getByRole('link', { name: 'Grow your first image', exact: true })).toBeVisible());
  await page.getByRole('link', { name: 'Grow your first image' }).click();
  await expect(cells(page)).toHaveCount(12);

  // words and photos wait for a garden, and say so before they are touched
  await everySize(page, () => expect(page.getByText('with a garden of your own')).toHaveCount(2));
  await words(page, /^Words/).click();
  await expect(page.getByRole('heading', { name: 'Open your garden' })).toBeVisible();
  await expect(page.getByText('Everything you have grown')).toHaveCount(0); // nothing yet
  await page.goBack();
  await words(page, /^A photo/).click();
  await expect(page.getByRole('heading', { name: 'Open your garden' })).toBeVisible();
  await page.goBack();
  await expect(cells(page)).toHaveCount(12);

  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  // Claude does nothing for a guest, and is not offered
  await expect(page.getByRole('link', { name: 'What I look for' })).toHaveCount(0);
  for (const n of [2, 3, 4]) {
    await words(page, 'Choose image 1').click();
    await expect(page.getByRole('textbox', { name: 'What should change?' })).toHaveCount(0);
    await words(page, 'Breed this one').click();
    await expect(page.getByRole('region', { name: `Generation ${n}` }).locator('.cell')).toHaveCount(12);
  }
  await words(page, 'Look closer at image 2').click();
  const last = new Date();
  last.setDate(last.getDate() + 30);
  await expect(menu(page)).toContainText(`Image, here until ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(last)}`);

  await act(page, 'Change', 'Say what should change');
  await expect(menu(page)).toContainText('Once you have a garden of your own, you can say in words');

  refusals.push('403 ');
  await act(page, 'Keep');
  await everySize(page, async () => {
    await expect(page.getByRole('heading', { name: 'Keep it in a garden of your own' })).toBeVisible();
    await expect(page.getByText('Everything you have grown comes with you.')).toBeVisible();
    await expect(page.locator('.trap')).not.toBeInViewport();
  });
  await fill(page, 'Grace');
  await words(page, 'Open my garden').click();
  await expect(menu(page)).toContainText('Image, kept');
  await page.goto('/garden');
  await expect(page.getByText('4 generations')).toBeVisible();
  // words are theirs from now on
  await page.goto('/new?from=words');
  await expect(page.getByRole('textbox', { name: 'Describe what you would like to see' })).toBeVisible();
});

test('the admin sees what people do, and no more than that', async ({ page }) => {
  await page.goto('/garden');
  await words(page, 'I already have one').click();
  await page.getByRole('textbox', { name: 'E-mail' }).fill('grace@example.com');
  await page.getByLabel('Password').fill('8 chars!');
  await words(page, 'Sign in').click();
  await expect(page.getByRole('heading', { name: 'Welcome back Grace' })).toBeVisible();
  command('guests', 'admin', 'grace@example.com');
  await page.goto('/people');
  await expect(page.getByText('Anyone can open a garden.')).toBeVisible();
  await expect(page.getByText('Claude, last 24 hours: $0 of $5, for everyone together.')).toBeVisible();
  await page.getByRole('link', { name: 'Activity' }).click();
  for (const [step, n] of [['Opened Imogene', 2], ['Grew an image', 1], ['Bred three times', 1], ['Were asked to join', 4], ['Opened a garden', 1]] as const)
    await expect(number(page, 'How far newcomers get', step), step).toHaveText(String(n));
  await expect(number(page, 'What made them join', 'To keep an image')).toHaveText(['1', '1']);
  await expect(number(page, 'What made them join', 'To use words')).toHaveText(['1', '0']);
  await expect(number(page, 'What members make', 'Images')).toHaveText('1');
  await expect(page.getByText('Of 1 member who came in that time.')).toBeVisible();
  const days = page.getByRole('region', { name: 'Here each day' });
  await expect(days.getByRole('row')).toHaveCount(1);
  await days.locator('svg').hover();
  await expect(days.locator('output')).toContainText('Guests 1, Members 1');
  await words(page, '7 days').click();
  await expect(words(page, '7 days')).toHaveAttribute('aria-pressed', 'true');
  for (const [other, title] of [['Français', 'Ce que font les membres'], ['English', 'What members make']] as const) {
    await words(page, other).click();
    await everySize(page, () => expect(page.getByRole('heading', { name: title })).toBeVisible());
  }
});

test('while no gardens are opened people still play, and those who have one come in', async ({ page, browser, refusals }) => {
  const admin = await (await browser.newContext({ baseURL: 'http://localhost:3079' })).newPage();
  await admin.request.post('/api/account/sign-in', { data: { email: 'grace@example.com', password: '8 chars!' } });
  const door = admin.getByRole('switch', { name: 'New accounts' });
  await admin.goto('/people');
  // it is shut while a form is being filled in
  await page.goto('/garden');
  await fill(page, 'Late');
  await door.click();
  await expect(admin.getByText('Nobody can open a garden. People still play without one.')).toBeVisible();
  refusals.push('403 ');
  await words(page, 'Open my garden').click();
  await expect(page.getByRole('heading', { name: 'No new gardens for now' })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveText('No new gardens are opened for now.');
  await everySize(page, () => expect(page.getByText('You can go on playing without one.')).toBeVisible());
  await expect(words(page, 'I don’t have one yet')).toHaveCount(0);
  await page.goto('/new');
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  await door.click();
  await expect(admin.getByText('Anyone can open a garden.')).toBeVisible();
  await page.goto('/garden');
  await expect(words(page, 'Open my garden')).toBeVisible();
  await expect(page.getByText('Everything you have grown comes with you.')).toBeVisible();
});

test('everyone reads what becomes of their data, in both languages', async ({ page }) => {
  await page.goto('/your-data');
  await expect(page.getByRole('link', { name: 'help@example.com' })).toBeVisible();
  for (const [other, titles] of [['Français', ['Ce qui est compté', 'Si vous nous laissez voir', 'Sans compte']], ['English', ['What is counted', 'If you let us see', 'Without an account']]] as const) {
    await words(page, other).click();
    await everySize(page, async () => {
      for (const name of titles) await expect(page.getByRole('heading', { name })).toBeVisible();
    });
  }
});

test('who ticks the box is followed step by step, and takes it back', async ({ page, browser, refusals }) => {
  const box = page.getByRole('checkbox', { name: 'Let us see how you use Imogene, so we can improve it.' });
  await page.goto('/garden');
  await everySize(page, () => expect(box).not.toBeChecked());
  await fill(page, 'Ana');
  await box.check();
  await page.screenshot({ path: 'test-results/box.png', fullPage: true });
  await words(page, 'Open my garden').click();
  await expect(page.getByRole('heading', { name: 'Welcome back Ana' })).toBeVisible();
  await page.goto('/new');
  await words(page, 'Begin').click();
  for (const n of [2, 3]) {
    await words(page, 'Choose image 1').click();
    await words(page, 'Breed this one').click();
    await expect(page.getByRole('region', { name: `Generation ${n}` }).locator('.cell')).toHaveCount(12);
  }
  await words(page, 'Look closer at image 2').click();
  await act(page, 'Keep');
  await expect(menu(page)).toContainText('Image, kept');
  await page.goto('/garden/album');
  await expect(page.getByRole('main')).not.toBeEmpty();

  const admin = await (await browser.newContext({ baseURL: 'http://localhost:3079' })).newPage();
  await admin.request.post('/api/account/sign-in', { data: { email: 'grace@example.com', password: '8 chars!' } });
  await admin.request.post('/api/account', { data: { name: 'Tom', email: 'tom@example.com', password: '8 chars!' } });
  await admin.request.post('/api/account/sign-in', { data: { email: 'grace@example.com', password: '8 chars!' } });
  await admin.goto('/people');
  await expect(admin.getByRole('listitem', { name: 'Tom' })).toBeVisible();
  await expect(admin.getByRole('link', { name: 'History' })).toHaveCount(1);
  await admin.getByRole('listitem', { name: 'Ana' }).getByRole('link', { name: 'History' }).click();
  const visits = admin.getByRole('main').getByRole('list').first().locator('> li');
  await expect(visits).toHaveCount(1);
  await expect(visits.locator('ul li')).toHaveText(['Opened a garden from “Sign in”', 'Grew from chance, bred 2 generations', 'Kept an image', 'Opened the album, then left']);
  await expect(admin.getByText(/^ana@example.com, joined .* and agreed to this the same day\.$/)).toBeVisible();
  await expect(admin.getByRole('img', { name: /: 6 things$/ })).toBeVisible();
  for (const [other, title] of [['Français', 'Visite par visite'], ['English', 'Visit by visit']] as const) {
    await words(admin, other).click();
    await everySize(admin, async () => {
      await expect(admin.getByRole('heading', { name: title })).toBeVisible();
      await admin.screenshot({ path: `test-results/history-${other}-${admin.viewportSize()!.width}.png`, fullPage: true });
    });
  }

  // the switch in the garden erases it all
  await page.goto('/garden');
  const follow = page.getByRole('switch', { name: 'Let us see how you use Imogene.' });
  await expect(follow).toHaveAttribute('aria-checked', 'true');
  await everySize(page, () => expect(page.getByText('Turning this off erases what we saw.')).toBeVisible());
  await page.screenshot({ path: 'test-results/garden.png' });
  await follow.click();
  await expect(follow).toHaveAttribute('aria-checked', 'false');
  await admin.reload();
  await expect(admin.getByRole('alert')).toHaveText('This person does not let their steps be seen.');
  await admin.getByRole('banner').getByRole('link', { name: 'Back to the people' }).click();
  await expect(admin.getByRole('listitem', { name: 'Ana' })).toBeVisible();
  await expect(admin.getByRole('link', { name: 'History' })).toHaveCount(0);
  await admin.goto('/garden');
  await expect(admin.getByRole('heading', { name: 'Welcome back Grace' })).toBeVisible();
  await expect(admin.getByRole('switch')).toHaveCount(0); // nobody looks at whoever looks after the people
  expect(refusals).toEqual([]);
});
