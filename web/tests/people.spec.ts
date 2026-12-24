// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Coming in by invitation, and looking after the people, on a server closed to strangers.
import { execFileSync } from 'node:child_process';
import type { Browser, Page } from '@playwright/test';
import { expect, noSideways, test, words } from './watched';

const PASSWORD = 'correct horse';
test.use({ baseURL: 'http://localhost:3075', permissions: ['clipboard-read', 'clipboard-write'] });

const command = (...args: string[]): string =>
  execFileSync('.venv/bin/python', ['-m', 'app.command', ...args], {
    cwd: '../server',
    env: { ...process.env, DATABASE_URL: `${(process.env.TEST_DATABASE ?? 'postgresql://imogene:imogene@localhost:5470').replace('postgresql:', 'postgresql+psycopg:')}/imogene_walk_closed` },
    encoding: 'utf8',
  }).trim();

let people = 0;
const address = (): string => `${test.info().project.name}-${test.info().workerIndex}-${++people}@example.com`;

/** Open the garden of whoever has just come in. */
async function openGarden(page: Page, email: string): Promise<void> {
  await page.getByRole('link', { name: 'My garden' }).click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada');
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await words(page, 'Open my garden').click();
  await expect(page.getByText('Nothing grows here yet.')).toBeVisible();
}

async function admin(page: Page): Promise<void> {
  const email = address();
  await page.goto(`/?invite=${command('invite', `Admin ${email}`)}`);
  await openGarden(page, email);
  await expect(page.getByRole('link', { name: 'People' })).toHaveCount(0);
  command('admin', email);
  await page.reload();
  await page.getByRole('link', { name: 'People' }).click();
  await expect(page.getByText('you', { exact: true })).toBeVisible();
}

/** Someone else, on a computer of their own. */
const stranger = async (browser: Browser): Promise<Page> => (await browser.newContext({ baseURL: 'http://localhost:3075', viewport: test.info().project.use.viewport })).newPage();

test('a stranger finds the door closed, whatever the address', async ({ page, refusals }) => {
  refusals.push('404 ');
  for (const path of ['/', '/garden', '/people', '/evolution/00000000-0000-0000-0000-000000000000']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Imogene is open by invitation for now' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'My garden' })).toHaveCount(0);
  }
  await noSideways(page);
  // what Imogene is, is for everyone to read; how to use it is for those who can
  await page.getByRole('link', { name: 'What is Imogene?' }).click();
  await expect(page.getByRole('heading', { name: 'Pictures that are bred, not drawn' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'How to use it' })).toHaveCount(0);
  await noSideways(page);
  await page.getByRole('link', { name: 'Ideas behind it' }).click();
  await expect(page.getByRole('heading', { name: 'The principles of evolution' })).toBeVisible();
  await expect(page.locator('.principles dt')).toHaveText(['Variation', 'Reproduction with changes', 'Fitness', 'A target that moves']);
  await expect(page.locator('.principles dd')).toHaveCount(8);
  await expect(page.getByRole('link', { name: /^Genetic Programming/ })).toHaveAttribute('href', /mitpress/);
  await expect(page.getByRole('heading', { name: 'You are the environment' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'The same formula, drawn as a tree' })).toBeVisible();
  await noSideways(page);
  await expect(page.getByRole('link', { name: 'The Chemical Basis of Morphogenesis' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Karl Sims' })).toHaveAttribute('href', 'https://www.karlsims.com/');
  await expect(page.getByRole('link', { name: 'Connection Machine' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Genetic Images' })).toHaveAttribute('href', /karlsims.*genetic-images/);
  await page.getByRole('link', { name: 'What it is' }).click();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Imogene is open by invitation for now' })).toBeVisible();
  await page.goto('/guide');
  await expect(page.getByRole('heading', { name: 'Imogene is open by invitation for now' })).toBeVisible();
  await page.goto('/?invite=made-up');
  await expect(page.getByRole('alert')).toHaveText('This invitation no longer works. Ask for a new one.');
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
  for (const [address, frames] of [['/', 1], ['/about', 4], ['/ideas', 4]] as const) {
    await page.goto(address);
    await expect(page.locator('.organism canvas, .shot canvas')).toHaveCount(frames);
    expect(await grown(), address).toEqual({ frames, grown: 0 });
  }
});

test('an admin invites someone, who comes in, is suspended, let back in and removed', async ({ page, browser }) => {
  await admin(page);
  const [name, email] = [`Mei ${address()}`, address()];
  const row = page.getByRole('listitem', { name }).or(page.getByRole('listitem').filter({ hasText: email })).first();
  await page.getByRole('textbox', { name: 'Who is it for?' }).fill(name);
  await words(page, 'Make a link').click();
  await expect(row).toContainText('Invited');
  await words(page, 'Copy').click();
  await expect(words(page, 'Copied')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await noSideways(page);
  // the longest header there is: every link, in French
  await words(page, 'Français').click();
  await page.getByRole('link', { name: 'Mon jardin' }).click();
  await expect(page.getByRole('link', { name: 'Personnes' })).toBeInViewport({ ratio: 1 });
  await expect(words(page, 'English')).toBeInViewport({ ratio: 1 });
  await noSideways(page);
  await words(page, 'English').click();
  await page.getByRole('link', { name: 'People' }).click();

  const mei = await stranger(browser);
  await mei.goto(link);
  await expect(mei.locator('.pool .cell')).toHaveCount(12);
  expect(new URL(mei.url()).search).toBe(''); // the invitation does not stay in the address
  await page.reload();
  await expect(row).toContainText('Came in, no account yet');
  await openGarden(mei, email);
  await page.reload();
  await expect(row).toContainText(`${email}, joined`);

  await row.getByRole('button', { name: 'Suspend' }).click();
  await expect(row).toContainText('suspended');
  await mei.goto('/');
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
  await mei.goto(link);
  await expect(mei.getByRole('alert')).toHaveText('This invitation no longer works. Ask for a new one.');
});

test('a withdrawn invitation is gone, and signing out closes the door again', async ({ page }) => {
  await admin(page);
  const name = `Sam ${address()}`;
  const row = page.getByRole('listitem', { name });
  await page.getByRole('textbox', { name: 'Who is it for?' }).fill(name);
  await words(page, 'Make a link').click();
  await row.getByRole('button', { name: 'Withdraw' }).click();
  await expect(row).toHaveCount(0);
  await page.getByRole('link', { name: 'My garden' }).click();
  await expect(page.getByText('Nothing grows here yet.')).toBeVisible(); // or its list would be asked for by nobody
  await words(page, 'Sign out').click();
  await expect(page.getByRole('heading', { name: 'Imogene is open by invitation for now' })).toBeVisible();
});
