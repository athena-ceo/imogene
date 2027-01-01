// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What every test of the application shares.
import { execFileSync } from 'node:child_process';
import { expect, type Page, test as plain } from '@playwright/test';

/** Any error in the page fails the test; a refusal from the server is expected only where a test says so. */
export const test = plain.extend<{ refusals: string[]; watch: void }>({
  refusals: async ({}, use) => use([]),
  watch: [
    async ({ page, refusals }, use) => {
      const wrong: string[] = [];
      // some browsers can share files and others can't: here none can, but where a test says so
      await page.addInitScript(() => Object.assign(navigator, { canShare: undefined }));
      page.on('pageerror', (e) => wrong.push(e.message));
      page.on('response', (r) => {
        if (r.status() >= 400 && !refusals.some((x) => `${r.status()} ${r.url()}`.includes(x))) wrong.push(`${r.status()} ${r.url()}`);
      });
      await use();
      expect(wrong).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

export const words = (page: Pick<Page, 'getByRole'>, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

/** The one button that goes back the way one came, by what it says. */
export const back = (page: Page, name?: string) => page.getByRole('banner').getByRole('link', { name: name ?? /^Back to /, exact: !!name });

/** The way through Imogene, at the top of every page or at the foot of a phone. */
export const way = (page: Page) => page.getByRole('banner').getByRole('navigation');
/** One of its parts. */
export const part = (page: Page, name: string) => way(page).getByRole('link', { name, exact: true });
/** A part as it is shown where Imogene opens. */
export const bud = (page: Page, name: string) => page.getByRole('main').getByRole('region', { name, exact: true });

/** The one menu, of the object that is open. */
export const menu = (page: Page) => page.locator('.menu');
/** One of its acts, or one of the ways there are to do the act that is open. */
export const acts = (page: Page, name: string) => menu(page).locator('.acts-of').getByText(name, { exact: true });
export const ways = (page: Page, name: string) => menu(page).locator('.ways-of').getByText(name, { exact: true });
/** Do something with the object: what is open already stays so. */
export async function act(page: Page, name: string, way?: string): Promise<void> {
  for (const it of [acts(page, name), ...(way ? [ways(page, way)] : [])]) if ((await it.getAttribute('aria-expanded')) !== 'true') await it.click();
}
/** What it is called, whether or not one can change that. */
export const called = (page: Page, name: string | RegExp) =>
  expect
    .poll(() => menu(page).locator('.who-is :is(input.name, strong)').evaluateAll(([it]) => (it instanceof HTMLInputElement ? it.value : (it?.textContent ?? ''))))
    .toMatch(typeof name === 'string' ? new RegExp(`^${name}$`) : name);

/** The families that live on an island. */
export const families = (page: Page) => page.getByRole('group', { name: 'Families' }).getByRole('button');
/** Down to one of the largest family, as the last of a small one may die at that very moment. */
export async function meet(page: Page): Promise<void> {
  const many = await families(page).evaluateAll((all) => all.map((b) => Number(/\d+$/.exec(b.textContent ?? '')?.[0] ?? 0)));
  await families(page).nth(many.indexOf(Math.max(...many))).click();
  await words(page, 'Go and see one').click();
}

/** Whoever has just come in is where Imogene opens, and is greeted in their garden. */
export async function greeted(page: Page, name: string): Promise<void> {
  await bud(page, 'Images').getByRole('link').first().click();
  await expect(page.getByRole('heading', { name: `Welcome back ${name}` })).toBeVisible();
}

/** What is done from the server's own computer. */
export const command = (door: 'closed' | 'beta', ...args: string[]): string =>
  execFileSync('.venv/bin/python', ['-m', 'app.command', ...args], {
    cwd: '../server',
    env: { ...process.env, DATABASE_URL: `${(process.env.TEST_DATABASE ?? 'postgresql://imogene:imogene@localhost:5470').replace('postgresql:', 'postgresql+psycopg:')}/imogene_walk_${door}` },
    encoding: 'utf8',
  }).trim();

export const noSideways = async (page: Page): Promise<void> =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

/** Someone with an account who has kept images by these names. */
export async function keeper(page: Page, ...names: string[]): Promise<string[]> {
  const send = async (method: 'post' | 'put', path: string, data: object) => (await page.request[method](`/api${path}`, { data })).json();
  await send('post', '/account', { name: 'Ana', email: `ana-${crypto.randomUUID()}@example.com`, password: 'correct horse' });
  if (!names.length) return [];
  const { seed } = await send('post', '/first', { origin: 'chance' });
  const { generation } = await send('post', '/evolutions', { origin: 'chance', seed, shown: names.map((_, i) => i), aside: {} });
  const images = generation.images.slice(0, names.length).map((i: { id: string }) => i.id);
  for (const [i, image] of images.entries()) await send('put', '/kept', { image, name: names[i] });
  return images;
}
