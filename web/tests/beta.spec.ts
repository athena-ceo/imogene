// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The public beta: people open an account without an invitation, while there are places.
import type { Page } from '@playwright/test';
import { command, expect, noSideways, test, words } from './watched';

test.use({ baseURL: 'http://localhost:3079' });

const SIZES = [{ width: 1440, height: 900 }, { width: 390, height: 844 }];

async function fill(page: Page, name: string): Promise<void> {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('textbox', { name: 'E-mail' }).fill(`${name.toLowerCase()}@example.com`);
  await page.getByLabel('Password').fill('8 chars!');
}

test('people come in while there are places, and the admin adds some or ends it', async ({ page, browser, refusals }) => {
  refusals.push('401 ');
  const someone = async (n: number): Promise<Page> => (await browser.newContext({ baseURL: 'http://localhost:3079', viewport: SIZES[n % 2] })).newPage();

  // a stranger reads what becomes of their data, and opens a garden
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Open your garden' })).toBeVisible();
  await expect(page.getByText(/places? left/)).toHaveCount(0);
  await page.getByRole('link', { name: 'Your data' }).click();
  await expect(page.getByRole('heading', { name: 'What goes to Claude' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'help@example.com' })).toBeVisible();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await noSideways(page);
  }
  await page.goBack();
  await noSideways(page);
  await expect(page.locator('.trap')).not.toBeInViewport();
  await page.getByRole('link', { name: 'What is Imogene?' }).click();
  await page.getByRole('link', { name: 'Open my garden' }).click();
  await fill(page, 'Grace');
  await words(page, 'Open my garden').click();
  await expect(page.getByRole('heading', { name: 'Welcome back Grace' })).toBeVisible();

  command('beta', 'admin', 'grace@example.com');
  await page.reload();
  await page.getByRole('link', { name: 'People' }).click();
  await expect(page.getByText('19 places left of 20')).toBeVisible();
  await expect(page.getByText('Claude, last 24 hours: $0 of $5, for everyone together.')).toBeVisible();
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await words(page, 'Français').click();
    await expect(page.getByText('19 places libres sur 20')).toBeVisible();
    await noSideways(page);
    await words(page, 'English').click();
    await noSideways(page);
  }

  // the last place goes to someone else while a form is being filled in
  await page.evaluate(() => fetch('/api/people/beta', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"places": 2}' }));
  const [ada, late] = [await someone(0), await someone(1)];
  await late.goto('/');
  await fill(late, 'Late');
  await ada.goto('/');
  await fill(ada, 'Ada');
  await words(ada, 'Open my garden').click();
  await expect(ada.getByRole('heading', { name: 'Welcome back Ada' })).toBeVisible();
  await words(late, 'Open my garden').click();
  await expect(late.getByRole('heading', { name: 'The beta is full for now' })).toBeVisible();
  await expect(late.getByRole('alert')).toHaveText('The last place has just been taken.');
  await noSideways(late);
  // the way back in stays
  await late.getByRole('textbox', { name: 'E-mail' }).fill('ada@example.com');
  await late.getByLabel('Password').fill('8 chars!');
  await words(late, 'Sign in').click();
  await expect(late.getByRole('heading', { name: 'Welcome back Ada' })).toBeVisible();

  await page.reload();
  await expect(page.getByText('0 places left of 2')).toBeVisible();
  await words(page, '10 more places').click();
  await expect(page.getByText('10 places left of 12')).toBeVisible();
  const next = await someone(1);
  await next.goto('/');
  await expect(next.getByRole('heading', { name: 'Open your garden' })).toBeVisible();
  await page.getByRole('switch', { name: 'Public beta' }).click();
  await expect(page.getByText('By invitation only')).toBeVisible();
  await next.reload();
  await expect(next.getByRole('heading', { name: 'Imogene is open by invitation for now' })).toBeVisible();
  await ada.reload();
  await expect(ada.getByRole('heading', { name: 'Welcome back Ada' })).toBeVisible();
});
