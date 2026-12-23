// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a person does, from the first image to the one they take away.
import { expect, type Page, test as plain } from '@playwright/test';

/** Any error in the page fails the test; a refusal from the server is expected only where a test says so. */
const test = plain.extend<{ refusals: string[]; watch: void }>({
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

const PHOTO = 'public/sample.jpg';
const words = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

async function begin(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
}

async function breed(page: Page, ...picks: number[]): Promise<void> {
  for (const n of picks) await words(page, `Choose image ${n}`).click();
  await words(page, /^Breed th/).click();
}

/** The colours seen in a canvas: more than one means that something was drawn. */
const colours = (page: Page, selector: string): Promise<number> =>
  page.locator(selector).first().evaluate((c: HTMLCanvasElement) => {
    const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < p.length; i += 4) seen.add((p[i]! << 16) | (p[i + 1]! << 8) | p[i + 2]!);
    return seen.size;
  });

const noSideways = async (page: Page): Promise<void> =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('images are bred, and the evolution is still there on return', async ({ page }) => {
  await begin(page);
  expect(await colours(page, '.pool canvas')).toBeGreaterThan(20);
  await breed(page, 2, 5);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await noSideways(page);
  const formulas = (): Promise<string[]> => page.locator('.look').evaluateAll((all) => all.map((b) => (b as HTMLElement).style.borderRadius));
  const before = await formulas();
  await page.reload();
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  expect(await formulas()).toEqual(before);
});

test('one can go back and take another way', async ({ page }) => {
  await begin(page);
  await breed(page, 1);
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
  await words(page, 'Generation 1').click();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await breed(page, 3);
  await expect(page.getByRole('region', { name: 'Generation 3' })).toBeVisible();
  await expect(page.locator('.node')).toHaveCount(3);
  await expect(words(page, 'Generation 3')).toBeInViewport();
  await noSideways(page);
});

test('an image is looked at closely, with its family and its formula', async ({ page }) => {
  await begin(page);
  await breed(page, 1, 2);
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
  await words(page, 'Look closer at image 5').click();
  const closeUp = page.getByRole('dialog', { name: 'Look closer' });
  await expect(closeUp.locator('.tile').first()).toBeVisible();
  await expect(page).toHaveURL(/image=/);
  const first = page.url();
  await page.keyboard.press('ArrowRight');
  await expect(page).not.toHaveURL(first);
  await page.keyboard.press('ArrowLeft');
  await expect(page).toHaveURL(first);
  // the family tree lists what the image came from
  await words(page, 'Family tree').click();
  await expect(page.getByText(/^\d ancestors? over 1 generation$/)).toBeVisible();
  await words(page, 'Formula').click();
  await expect(page.locator('.formula')).toHaveText(/^\(image\s+\(form/);
  await noSideways(page);
  // down to a parent, which belongs to the first generation
  await words(page, 'Close-up').click();
  await page.keyboard.press('ArrowDown');
  await expect(words(page, 'Choose this one')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
});

test('a close-up is dragged to its neighbour', async ({ page, viewport }) => {
  await begin(page);
  await words(page, 'Look closer at image 5').click();
  await expect(page).toHaveURL(/image=/);
  await expect(page.locator('.tile').nth(2)).toBeVisible();
  const first = page.url();
  const [x, y] = [viewport!.width / 2, viewport!.height * 0.4];
  // a neighbour can be pulled in once its own family is known
  await expect(async () => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - viewport!.width * 0.3, y, { steps: 8 });
    await page.mouse.up();
    await expect(page).not.toHaveURL(first, { timeout: 1500 });
  }).toPass();
});

test('a photo grows into filters, and one is taken away', async ({ page }) => {
  await page.goto('/');
  await words(page, 'A photo').click();
  const [sent] = await Promise.all([page.waitForResponse('**/api/photos'), page.locator('input[type=file]').setInputFiles(PHOTO)]);
  expect(sent.status()).toBe(201);
  await page.waitForResponse('**/api/first');
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Look closer at image 1').click();
  await page.getByRole('link', { name: 'Keep' }).click();
  await expect(page.locator('.frame canvas')).toBeVisible();
  const [file] = await Promise.all([page.waitForEvent('download'), words(page, 'Download').click()]);
  expect(file.suggestedFilename()).toBe('Imogene.png');
});

test('an image is kept with an account, and a new evolution grows from it', async ({ page, refusals }, info) => {
  refusals.push('403 ');
  await begin(page);
  await words(page, 'Look closer at image 3').click();
  await page.getByRole('link', { name: 'Keep' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Tide');
  await words(page, 'Keep it').click();
  await expect(page.getByRole('alert')).toHaveText('You need an account to keep an image.');
  const answer = await page.request.post('/api/account', { data: { email: `${info.project.name}@example.com`, password: 'correct horse' } });
  expect(answer.status()).toBe(201);
  await words(page, 'Keep it').click();
  await expect(words(page, 'Kept')).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Tide');
  await page.goto('/');
  await words(page, 'An image I kept').click();
  await expect(words(page, 'Tide')).toHaveAttribute('aria-pressed', 'true');
});

test('a formula is drawn as it is typed, and a mistake is explained', async ({ page, refusals }) => {
  refusals.push('422 ');
  await page.goto('/');
  await words(page, 'A formula').click();
  await expect(page.locator('.pool .cell')).toHaveCount(1);
  await page.getByRole('textbox', { name: 'Formula' }).fill('(free (rigde x))');
  await expect(page.locator('.origins [role=status]')).toContainText('rigde');
  await expect(words(page, 'Begin')).toBeDisabled();
});

test('a slow moment shows the double helix', async ({ page }) => {
  await begin(page);
  await page.route('**/breed', async (route) => {
    await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await breed(page, 4);
  await expect(page.getByRole('status', { name: 'Working' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Working' })).toHaveCount(0);
});

test('what cannot be shown says why', async ({ page, refusals }) => {
  refusals.push('401 ');
  await page.goto('/evolution/00000000-0000-0000-0000-000000000000');
  await expect(page.getByRole('alert')).toBeVisible();
});

test.describe('in French', () => {
  test.use({ locale: 'fr-FR' });
  test('the words are French, and the choice of language lasts', async ({ page, refusals }) => {
    await page.goto('/');
    await expect(words(page, 'Commencer')).toBeVisible();
    await noSideways(page);
    refusals.push('422 ');
    await words(page, 'Une formule').click();
    await page.getByRole('textbox', { name: 'Formule' }).fill('(free (rigde x))');
    await expect(page.locator('.origins [role=status]')).toHaveText('Aucune fonction ne s’appelle « rigde ».');
    await words(page, 'English').click();
    await page.reload();
    await expect(words(page, 'Begin')).toBeVisible();
  });
});

test('a close-up that changes size stays where it is, and stays closed once closed', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 2').click();
  const closeUp = page.getByRole('dialog', { name: 'Look closer' });
  await expect(closeUp.getByRole('button', { name: 'Choose this one' })).toBeVisible();
  // whoever writes the address during a change of size could open again what was just closed
  await page.evaluate(() => {
    const replace = history.replaceState;
    history.replaceState = function (...a) {
      document.title = 'address written';
      return replace.apply(this, a);
    };
  });
  const { width, height } = page.viewportSize()!;
  const before = await closeUp.locator('.field').boundingBox();
  await page.setViewportSize({ width: width - 40, height: height - 60 });
  await expect.poll(async () => (await closeUp.locator('.field').boundingBox())!.height).toBeLessThan(before!.height);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await page.title()).not.toBe('address written');
  await page.keyboard.press('Escape');
  await expect(closeUp).toHaveCount(0);
});
