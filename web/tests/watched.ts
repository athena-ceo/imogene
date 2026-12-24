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

/** What is done from the server's own computer. */
export const command = (door: 'closed' | 'beta', ...args: string[]): string =>
  execFileSync('.venv/bin/python', ['-m', 'app.command', ...args], {
    cwd: '../server',
    env: { ...process.env, DATABASE_URL: `${(process.env.TEST_DATABASE ?? 'postgresql://imogene:imogene@localhost:5470').replace('postgresql:', 'postgresql+psycopg:')}/imogene_walk_${door}` },
    encoding: 'utf8',
  }).trim();

export const noSideways = async (page: Page): Promise<void> =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
