// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a person does, from the first image to the one they take away.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { act, acts, back, expect, keeper, menu, noSideways, part, test, words } from './watched';

const PHOTO = 'public/sample.jpg';

async function begin(page: Page): Promise<void> {
  await page.goto('/new');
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

test('the bud of every image is within reach, whatever is beside it', async ({ page }) => {
  await begin(page);
  await calm(page);
  for (let n = 1; n <= 12; n++) await words(page, `Choose image ${n}`).click();
  await expect(words(page, 'Breed these 12')).toBeVisible();
});

/** The garden does not answer until it is told to. What is given back lets it, and waits until the page has heard. */
async function silent(page: Page): Promise<() => Promise<void>> {
  let answer = (): void => undefined;
  const waits = new Promise<void>((done) => (answer = done));
  await page.route(/\/api\/kept$/, async (route) => {
    await waits;
    await route.continue();
  });
  return async () => {
    const answered = page.waitForResponse(/\/api\/kept$/);
    answer();
    await answered;
    await expect(page.locator('.waiting')).toHaveCount(0);
  };
}

test('a name that is written before the garden has answered stays', async ({ page }) => {
  const answer = await silent(page);
  await begin(page);
  await enlarge(page, 2);
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Tide pool');
  await answer();
  await expect(name).toHaveValue('Tide pool');
});

for (const kept of [false, true])
  test(`no name comes into the field once one is in it, for an image that is ${kept ? 'kept' : 'new'}`, async ({ page }) => {
    const [image] = await keeper(page, 'Old moss');
    if (!kept) for (const k of await (await page.request.get('/api/kept')).json()) await page.request.delete(`/api/kept/${k.kept}`);
    const answer = await silent(page);
    await page.goto(`/keep/${image}`);
    const name = page.getByRole('textbox', { name: 'Name' });
    await name.focus();
    await answer();
    if (kept) await expect(page.getByText('It is in your garden.')).toBeVisible();
    await page.waitForTimeout(300); // time for a name to come
    await expect(name).toHaveValue('');
    // it was only waiting for the person to leave
    await name.blur();
    await expect(name).toHaveValue(kept ? 'Old moss' : /./);
    // and what is there when one begins to write is one's own to change
    await page.reload();
    await expect(name).toHaveValue(/./);
    await name.fill('Tabby');
    if (kept) await Promise.all([page.waitForResponse((r) => r.request().method() === 'PUT'), name.press('Enter')]);
    else await act(page, 'Keep');
    await expect(page.getByText('It is in your garden.')).toBeVisible();
    await page.reload();
    await expect(name).toHaveValue('Tabby');
  });

/** The image in the middle of the flower. Pressing it chooses it. */
const heart = (page: Page, n: number) => page.locator('.cell.heart').getByRole('button', { name: `Choose image ${n}`, exact: true });
/** Every image is where it goes. */
async function calm(page: Page): Promise<void> {
  const at = (): Promise<string> => page.locator('.pool .cell').evaluateAll((all) => all.map((c) => c.getAttribute('style')).join());
  await expect(async () => {
    const before = await at();
    await page.waitForTimeout(120);
    expect(await at()).toBe(before);
  }).toPass();
}
/** The page of an image alone, as one comes to it from the garden. */
async function onItsPage(page: Page, n: number): Promise<void> {
  await words(page, `Look closer at image ${n}`).click();
  await expect(page).toHaveURL(/image=/);
  await page.goto(`/keep/${new URL(page.url()).searchParams.get('image')}`);
}
/** Look at an image as large as it can be. */
async function enlarge(page: Page, n: number): Promise<void> {
  await words(page, `Look closer at image ${n}`).click();
  await words(page, 'Larger, to keep or share it').click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toBeVisible();
}

test('an image is looked at closely, with its family and its formula', async ({ page }) => {
  await begin(page);
  await breed(page, 1, 2);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Look closer at image 5').click();
  await expect(heart(page, 5)).toBeFocused();
  await expect(page).toHaveURL(/image=/);
  await expect(page.locator('.pool .cell')).toHaveCount(12); // the others are its petals
  const first = page.url();
  await page.keyboard.press('ArrowRight');
  await expect(page).not.toHaveURL(first);
  await page.goBack(); // to all of them: going from one to the next adds no page
  await expect(page.locator('.cell.heart')).toHaveCount(0);
  await words(page, 'Look closer at image 5').click();
  // the family tree lists what the image came from
  await act(page, 'Family');
  await expect(page.getByText(/^\d ancestors? over 1 generation$/)).toBeVisible();
  await expect.poll(() => page.locator('.pool path').count()).toBeGreaterThan(0);
  await noSideways(page);
  await back(page, 'Back to the image').click();
  await act(page, 'Inside');
  await expect(page.locator('.formula')).toHaveText(/^\(image\s+\(form/);
  await noSideways(page);
  // to a parent, which belongs to the first generation, and stands among its own
  await act(page, 'Family');
  await calm(page);
  await page.locator('.cell:not(.heart) .look').first().click();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await expect(page.locator('.cell.heart')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cell.heart')).toHaveCount(0);
  await expect(page.locator('.pool .cell')).toHaveCount(12);
});

test('an ancestor in the family tree leads to where it grew, and what was chosen is still so on return', async ({ page }) => {
  await begin(page);
  await breed(page, 1);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Choose image 4').click();
  await words(page, 'Look closer at image 5').click();
  await act(page, 'Family');
  await expect(page.locator('.pool .cell')).toHaveCount(2);
  await calm(page);
  await page.locator('.cell:not(.heart) .look').click();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await expect(heart(page, 1)).toBeVisible();
  await expect(page.locator('.cell.chosen')).toHaveCount(1); // what it was bred from
  await page.goBack();
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
  await expect(page.locator('.cell.chosen')).toHaveCount(1);
});

test('one steps back from a parent at once, and nothing opens it again', async ({ page }) => {
  await begin(page);
  await breed(page, 1);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Look closer at image 5').click();
  await act(page, 'Family');
  await expect(page.locator('.pool .cell')).toHaveCount(2);
  await calm(page);
  // what is asked of a family from here on is answered late
  let answered = 0;
  await page.route(/\/family$/, async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
    answered++;
  });
  await page.locator('.cell:not(.heart) .look').click();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect.poll(() => answered).toBeGreaterThan(0);
  await page.waitForTimeout(500);
  await expect(page.locator('.cell.heart')).toHaveCount(0);
  expect(page.url()).not.toContain('image=');
});

test('an address that names only the image finds its generation', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 3').click();
  await expect(page).toHaveURL(/image=/);
  const image = new URL(page.url()).searchParams.get('image')!;
  await back(page, 'Back to generation 1').click();
  await breed(page, 3);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await page.goto(`${new URL(page.url()).pathname}?image=${image}`);
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await expect(heart(page, 3)).toBeVisible();
});

test('when nothing pleases, other images take the place of these', async ({ page }) => {
  await keeper(page);
  const shapes = (): Promise<string[]> => page.locator('.pool .cell').evaluateAll((all) => all.map((b) => (b as HTMLElement).style.borderRadius || (b.firstElementChild as HTMLElement).style.borderRadius));
  const fresh = async (button: string): Promise<void> => {
    await expect(page.locator('.pool .cell')).toHaveCount(12);
    const before = await shapes();
    await words(page, button).click();
    await expect.poll(async () => (await shapes()).filter((s) => before.includes(s)).length).toBe(0);
    await expect(page.locator('.pool .cell')).toHaveCount(12);
  };
  await page.goto('/new');
  await fresh('Throw again');
  await words(page, 'A photo').click();
  await page.waitForResponse('**/api/first');
  await expect(words(page, 'Throw again')).toBeEnabled();
  await fresh('Throw again');
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
  await fresh('Other images');
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
  await noSideways(page);
});

/** Every picture of the page is there, as one comes to it. */
async function pictured(page: Page, many: number): Promise<void> {
  const pictures = page.locator('main img, .opening img');
  await expect(pictures).toHaveCount(many);
  for (const picture of await pictures.all()) {
    await picture.scrollIntoViewIfNeeded();
    await expect.poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  }
}

test('one reads what Imogene is and how to use it, then begins', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'What is Imogene?' }).click();
  await expect(page).toHaveURL(/about$/);
  await expect(page.locator('main h2')).toHaveText(['Images are bred, not drawn', 'An image becomes a skin', 'Creatures have young', 'The island takes shape', 'Then the island comes alive', 'Change a gene, change the image']);
  await pictured(page, 5);
  const shown = (): Promise<string> => page.locator('.genes canvas').evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const blank = await page.evaluate(() => document.createElement('canvas').toDataURL());
  await expect.poll(shown).not.toBe(blank);
  const flower = await shown();
  await expect(page.locator('.genes .mark')).toHaveCount(0);
  await words(page, 'Eleven petals').click();
  await expect(page.locator('.genes .mark')).toHaveText('11');
  await expect.poll(shown).not.toBe(flower);
  await noSideways(page);
  await page.getByRole('link', { name: 'How to use it' }).last().click();
  await expect(page.locator('.part')).toHaveCount(3);
  await expect(page.locator('.step')).toHaveCount(23);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await pictured(page, 14);
  await words(page, 'Your island').click();
  await expect(page.getByRole('heading', { name: 'Your island' })).toBeInViewport();
  await noSideways(page);
  await words(page, 'Français').click();
  await expect(page.getByRole('heading', { name: 'Retrouver votre jardin' })).toBeVisible();
  await noSideways(page);
  await page.getByRole('link', { name: 'Les idées derrière' }).click();
  await expect(page.locator('main h2').first()).toHaveText('Qu’est-ce que l’évolution ?');
  await expect(page.locator('.idea .mark').first()).toBeVisible();
  await pictured(page, 7);
  await expect(page.locator('.reading li')).toHaveCount(48);
  expect((await page.locator('.idea .mark').allTextContents()).join('')).toBe('(veins 3 7)');
  await noSideways(page);
  await page.getByRole('link', { name: 'Comment s’en servir' }).click();
  await page.getByRole('link', { name: 'Commencer' }).click();
  await expect(page.locator('.pool .cell')).toHaveCount(12);
});

test('a petal that is touched changes places with the heart, and the others stay where they are', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 5').click();
  await calm(page);
  const places = (): Promise<Record<string, string>> =>
    page.locator('.cell:not(.heart)').evaluateAll((all) => Object.fromEntries(all.map((c) => [c.querySelector('.look')!.getAttribute('aria-label'), (c as HTMLElement).style.transform])));
  const before = await places();
  await words(page, 'Look closer at image 8').click();
  await expect(heart(page, 8)).toBeVisible();
  await calm(page);
  const after = await places();
  const [five, eight] = ['Look closer at image 5', 'Look closer at image 8'] as const;
  delete before[eight];
  expect(after[five]).toBeTruthy();
  delete after[five];
  expect(after).toEqual(before);
  await noSideways(page);
});

test('the flower turns under a drag, which chooses nothing and closes nothing', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 5').click();
  await calm(page);
  const petal = words(page, 'Look closer at image 1');
  const from = (await petal.boundingBox())!;
  const box = (await page.locator('.pool').boundingBox())!;
  const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  // to the other side of the middle
  await page.mouse.move(2 * middle.x - from.x - from.width / 2, 2 * middle.y - from.y - from.height / 2 + 20, { steps: 6 });
  await page.mouse.up();
  await calm(page);
  await expect(heart(page, 5)).toHaveAttribute('aria-pressed', 'false');
  const to = (await petal.boundingBox())!;
  expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(60);
  // beside the images, a touch steps back
  await page.mouse.click(box.x + 3, middle.y + (test.info().project.name === 'phone' ? -box.height * 0.22 : 0));
  await expect(page.locator('.cell.heart')).toHaveCount(0);
});

test('the keyboard stays on a petal when the flower takes another size', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 5').click();
  await expect(heart(page, 5)).toBeFocused();
  await calm(page);
  const petal = words(page, 'Look closer at image 6');
  await petal.focus();
  const { width, height } = page.viewportSize()!;
  const where = (): Promise<string | null> => page.locator('.cell.heart').getAttribute('style');
  const before = await where();
  await page.setViewportSize({ width, height: height - 60 });
  await expect.poll(where).not.toBe(before);
  await calm(page);
  await expect(petal).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heart(page, 6)).toBeFocused();
});

test('touching the heart chooses it, and touching it again takes that back', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 5').dblclick(); // the second click must not choose what the first one opened
  const middle = heart(page, 5);
  await expect(middle).toHaveAttribute('aria-pressed', 'false');
  await calm(page);
  const touch = (): Promise<void> => (test.info().project.name === 'phone' ? middle.tap() : middle.click());
  await touch();
  await expect(middle).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.cell.heart')).toHaveClass(/chosen/);
  await expect(words(page, 'Breed this one')).toBeVisible();
  await noSideways(page);
  await page.waitForTimeout(600); // two quick ones would be a double click
  await touch();
  await expect(middle).toHaveAttribute('aria-pressed', 'false');
  // another one comes to the middle, and is chosen there, also by the keyboard
  await words(page, 'Look closer at image 6').focus();
  await page.keyboard.press('Enter');
  await expect(heart(page, 6)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heart(page, 6)).toHaveAttribute('aria-pressed', 'true');
  await back(page, 'Back to generation 1').click();
  await expect(page.locator('.cell.heart')).toHaveCount(0);
  await expect(page.locator('.cell.chosen')).toHaveCount(1);
  // and one breeds from within the flower
  await words(page, 'Look closer at image 2').click();
  await heart(page, 2).click();
  await words(page, 'Breed these 2').click();
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await expect(page.locator('.cell.heart')).toHaveCount(0);
});

test('an image is alone, as large as the screen, and one goes from it to the next and back', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 12').click();
  await calm(page);
  const before = (await page.locator('.cell.heart').boundingBox())!;
  await words(page, 'Larger, to keep or share it').click();
  await expect(page).toHaveURL(/large=/);
  await calm(page);
  const after = (await page.locator('.cell.heart').boundingBox())!;
  expect(after.width).toBeGreaterThan(before.width * 1.15);
  expect(after.x).toBeGreaterThanOrEqual(0);
  await noSideways(page);
  // it is there to be looked at: touching it changes nothing
  await page.mouse.click(after.x + 40, after.y + 60);
  await expect(words(page, 'Look closer at image 12')).toBeVisible();
  await expect(page.locator('.cell.chosen')).toHaveCount(0);
  // by a swipe, and by the keyboard
  const [x, y] = [after.x + after.width * 0.7, after.y + after.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 90, y, { steps: 4 });
  await page.mouse.up();
  await expect(words(page.locator('.cell.heart'), 'Look closer at image 1')).toBeVisible(); // after the last one comes the first
  await page.keyboard.press('ArrowLeft');
  await expect(words(page.locator('.cell.heart'), 'Look closer at image 12')).toBeVisible();
  // a name being written keeps its arrows
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Moss');
  await name.press('ArrowLeft');
  await expect(name).toHaveValue('Moss');
  await expect(words(page.locator('.cell.heart'), 'Look closer at image 12')).toBeVisible();
  // one step back at a time
  await page.keyboard.press('Escape');
  await expect(heart(page, 12)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.cell.heart')).toHaveCount(0);
});

test('two photos grow into one image', async ({ page }) => {
  await keeper(page);
  await page.goto('/new');
  await words(page, 'A photo').click();
  const input = page.locator('input[type=file]');
  await Promise.all([page.waitForResponse('**/api/photos'), input.setInputFiles(PHOTO)]);
  await expect(input).toHaveCount(2);
  const first = page.waitForResponse(async (r) => r.url().endsWith('/api/first') && r.request().postDataJSON().photos.length === 2);
  const blue = await page.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 });
    const g = c.getContext('2d')!;
    g.fillStyle = '#0000ff';
    g.fillRect(0, 0, 60, 40);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  await input.last().setInputFiles({ name: 'blue.png', mimeType: 'image/png', buffer: Buffer.from(blue, 'base64') });
  expect((await (await first).json()).images.every((i: { formula: string }) => /\bphoto2\b/.test(i.formula))).toBe(true);
  await expect(words(page, 'Remove the second photo')).toBeVisible();
  // each photo is drawn as itself, though many images are drawn at the same moment
  const middle = (selector: string) =>
    page.locator(selector).evaluate((c: HTMLCanvasElement) => [...c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data].slice(0, 3));
  await expect.poll(async () => (await middle('.second canvas'))[2]! - (await middle('.second canvas'))[0]!).toBeGreaterThan(200);
  expect((await middle('[data-origin=photo] canvas'))[2]).toBeLessThan(200);
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
});

test('a second photo can be taken away', async ({ page }) => {
  await keeper(page);
  await page.goto('/new');
  await words(page, 'A photo').click();
  const input = page.locator('input[type=file]');
  await Promise.all([page.waitForResponse('**/api/photos'), input.setInputFiles(PHOTO)]);
  await expect(input).toHaveCount(2);
  await Promise.all([page.waitForResponse('**/api/photos'), input.last().setInputFiles(PHOTO)]);
  // the page is drawing, which takes minutes without a graphics card: this may wait as long as the test may last
  await words(page, 'Remove the second photo').click({ timeout: 0 });
  await expect(words(page, 'Add a second photo')).toBeVisible();
  await expect(words(page, 'Remove the second photo')).toHaveCount(0);
});

test('a photo grows into filters, and one is taken away', async ({ page }) => {
  await keeper(page);
  await page.goto('/new');
  await words(page, 'A photo').click();
  const asked: string[] = []; // of Claude, for a name: never for an image made from a photo
  page.on('request', (r) => void (r.url().endsWith('/name') && asked.push(r.url())));
  const [sent] = await Promise.all([page.waitForResponse('**/api/photos'), page.locator('input[type=file]').setInputFiles(PHOTO)]);
  expect(sent.status()).toBe(201);
  await page.waitForResponse('**/api/first');
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  await enlarge(page, 1);
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(/./);
  const name = await page.getByRole('textbox', { name: 'Name' }).inputValue();
  await expect(page.getByRole('group', { name: 'Choose a format' })).toHaveCount(0); // it is as large as the photo
  await act(page, 'Share');
  await expect(page.getByRole('group', { name: 'Choose a format' })).toHaveCount(0);
  const [file] = await Promise.all([page.waitForEvent('download'), words(page, 'Download').last().click()]);
  expect(file.suggestedFilename()).toBe(`${name}.png`);
  expect(asked).toEqual([]);
});

test('an image about to be kept has a name already, which is one’s own to change', async ({ page }) => {
  await keeper(page);
  // Claude takes its time, and nothing waits for it
  let answer = (): void => undefined;
  const waits = new Promise<void>((done) => (answer = done));
  await page.route(/\/name$/, async (route) => {
    await waits;
    await route.continue();
  });
  await begin(page);
  await onItsPage(page, 2);
  const name = page.getByRole('textbox', { name: 'Name' });
  await expect(name).toHaveValue(/^[A-Z][a-z]+( [a-z]+)+$/);
  await expect(acts(page, 'Keep')).toBeEnabled();
  await act(page, 'Share');
  const formats = page.getByRole('group', { name: 'Choose a format' });
  await expect(formats.getByRole('button')).toHaveCount(5);
  await words(formats, 'Phone').click();
  await expect(words(formats, 'Phone')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('1290 × 2796 pixels')).toBeVisible();
  answer();
  await expect(name).toHaveValue(/^(Low tide|Embers)$/);
  await words(page, 'Français').click();
  const nom = page.getByRole('textbox', { name: 'Nom' });
  await expect(nom).toHaveValue(/^(Marée basse|Braises)$/);
  await noSideways(page);
  // what one writes stays, also nothing at all
  await nom.fill('');
  await words(page, 'English').click();
  await expect(name).toHaveValue('');
});

const PASSWORD = 'correct horse';
let people = 0;

/** Fill in the way into the garden, and take it. Each test has a person of its own. */
async function openGarden(page: Page): Promise<string> {
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada');
  const email = `${test.info().project.name}-${test.info().workerIndex}-${++people}@example.com`;
  await page.getByRole('textbox', { name: 'E-mail' }).fill(email);
  await page.getByLabel('Password').fill(PASSWORD);
  await words(page, 'Open my garden').click();
  return email;
}

test('an image is kept by opening a garden, and a new evolution grows from it', async ({ page, refusals }) => {
  refusals.push('403 ');
  await begin(page);
  await enlarge(page, 3);
  await page.getByRole('textbox', { name: 'Name' }).fill('Tide');
  await act(page, 'Keep');
  await expect(page.getByRole('heading', { name: 'Keep it in a garden of your own' })).toBeVisible();
  await noSideways(page);
  await openGarden(page);
  // the image that was being kept is kept, without asking again
  await expect(page.getByText('It is in your garden.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Tide');
  await page.goto('/new');
  await words(page, 'An image I kept').click();
  await expect(words(page, 'Tide')).toHaveAttribute('aria-pressed', 'true');
  // and it hangs in the garden
  await part(page, 'Images').click();
  await expect(page.getByRole('link', { name: 'Kept' })).toHaveAttribute('aria-current', 'page');
  await noSideways(page);
  await words(page, 'Tide').click();
  await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('Tide');
});

test('evolutions grow in the garden, are named there, and are continued', async ({ page }) => {
  await begin(page);
  await breed(page, 2, 5);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await page.getByRole('link', { name: 'Sign in' }).click();
  await openGarden(page);
  const plant = page.getByRole('region', { name: 'Untitled' });
  await expect(plant).toContainText('2 generations');
  expect(await colours(page, '.plant canvas')).toBeGreaterThan(1);
  await noSideways(page);
  const name = page.getByRole('textbox', { name: 'Name' });
  await name.fill('Low tide');
  await Promise.all([page.waitForResponse((r) => r.request().method() === 'PATCH'), name.press('Enter')]);
  await page.reload();
  await words(page, 'Continue Low tide').click();
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
  await page.goBack();
  await words(page, 'Generation 1').click();
  await expect(page.getByRole('region', { name: 'Generation 1' })).toBeVisible();
});

test('one leaves the garden and comes back to it', async ({ page, refusals }) => {
  await page.goto('/garden');
  const mail = page.getByRole('textbox', { name: 'E-mail' });
  refusals.push('422 ', '401 ');
  await mail.fill('nobody');
  await words(page, 'Open my garden').click();
  await expect(page.getByRole('alert')).toHaveText('Tell Imogene your name.');
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada');
  await words(page, 'Open my garden').click();
  await expect(page.getByRole('alert')).toHaveText('This e-mail address doesn’t look right.');
  const email = await openGarden(page);
  await expect(page.getByText('Nothing grows here yet.')).toBeVisible();
  await words(page, 'Sign out').click();
  await expect(page.getByRole('link', { name: 'Grow your first image' })).toBeVisible();
  await page.getByRole('link', { name: 'Sign in' }).click();
  await words(page, 'I already have one').click();
  await mail.fill(email);
  const typed = page.getByLabel('Password');
  await typed.fill('not this one');
  await expect(typed).toHaveAttribute('type', 'password');
  await words(page, 'Show what I type').click();
  await expect(typed).toHaveAttribute('type', 'text');
  await expect(typed).toHaveValue('not this one');
  await words(page, 'Hide what I type').click();
  await expect(typed).toHaveAttribute('type', 'password');
  await words(page, 'Sign in').click();
  await expect(page.getByRole('alert')).toHaveText('The address or the password is wrong.');
  await page.getByLabel('Password').fill(PASSWORD);
  await words(page, 'Sign in').click();
  await expect(page.getByText('Nothing grows here yet.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome back Ada' })).toBeVisible();
  await words(page, 'Change my name').click();
  await page.getByRole('textbox', { name: 'Your name' }).fill('Zoé');
  await words(page, 'Keep').click();
  await expect(page.getByRole('heading', { name: 'Welcome back Zoé' })).toBeVisible();
});

test('a photo is removed for good, once one is sure', async ({ page }) => {
  await page.goto('/garden');
  await openGarden(page);
  await expect(page.getByText('Nothing grows here yet.')).toBeVisible();
  const file = { name: 'cat.jpg', mimeType: 'image/jpeg', buffer: readFileSync(PHOTO) };
  expect((await page.request.post('/api/photos', { multipart: { file } })).status()).toBe(201);
  await page.getByRole('link', { name: 'Kept' }).click();
  await expect(words(page, 'Your photo 1')).toBeVisible();
  await words(page, 'Your photo 1').click();
  await act(page, 'Let go');
  await expect(menu(page)).toContainText('This can’t be undone.');
  await words(page, 'Remove').click();
  await expect(page.getByRole('heading', { name: 'Your photos' })).toHaveCount(0);
  expect(await (await page.request.get('/api/photos')).json()).toEqual([]);
});

test('what was set aside is shown with its reason, and can be put back', async ({ page }) => {
  await keeper(page);
  await begin(page);
  // chance decides what is set aside, so the reasons are given here
  const [evolution] = await (await page.request.get('/api/evolutions')).json();
  const shown = await page.request.put(`/api/generations/${evolution.stem[0].id}/shown`, {
    data: { shown: [...Array(12).keys()], aside: { 12: 'flat', 13: 'flat', 14: 'noisy', 15: 'spare' } },
  });
  expect(shown.status()).toBe(200);
  await page.reload();
  await page.getByRole('link', { name: 'What I look for' }).click();
  const flat = page.getByRole('region', { name: 'Too flat' });
  await expect(flat.getByRole('button', { name: /^Put back/ })).toHaveCount(2);
  await noSideways(page);
  await flat.getByRole('button', { name: 'Put back image 1' }).click();
  await expect(flat.getByRole('button', { name: /^Put back/ })).toHaveCount(1);
  const check = page.getByRole('switch', { name: 'Static: Set aside' });
  await check.click();
  await expect(check).not.toBeChecked();
  await page.reload();
  await expect(check).not.toBeChecked();
  await back(page, 'Back to the images').click();
  await expect(page.locator('.pool .cell')).toHaveCount(13);
  await noSideways(page);
  await breed(page, 13, 1);
  await expect(page.getByRole('region', { name: 'Generation 2' })).toBeVisible();
});

test.describe('on a screen with fine pixels', () => {
  test.use({ deviceScaleFactor: 2 });
  test('images set aside are seen whole', async ({ page }) => {
    await keeper(page);
    await begin(page);
    const [evolution] = await (await page.request.get('/api/evolutions')).json();
    await page.request.put(`/api/generations/${evolution.stem[0].id}/shown`, { data: { shown: [...Array(12).keys()], aside: { 12: 'flat' } } });
    await page.reload();
    await page.getByRole('link', { name: 'What I look for' }).click();
    const image = page.getByRole('button', { name: 'Put back image 1' });
    await expect.poll(() => image.locator('canvas').evaluate((c: HTMLCanvasElement) => c.width)).toBeGreaterThan(200); // it is drawn
    const [frame, drawn] = [await image.boundingBox(), await image.locator('canvas').boundingBox()];
    expect(Math.abs(drawn!.width - frame!.width)).toBeLessThan(2);
    expect(Math.abs(drawn!.height - frame!.height)).toBeLessThan(2);
  });
});

test('a formula is drawn as it is typed, and a mistake is explained', async ({ page, refusals }) => {
  refusals.push('422 ');
  await page.goto('/new');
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
    await page.goto('/new');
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

test('a flower that changes size keeps its heart, and stays closed once closed', async ({ page }) => {
  await begin(page);
  await words(page, 'Look closer at image 2').click();
  await expect(heart(page, 2)).toBeVisible();
  await calm(page);
  const { width, height } = page.viewportSize()!;
  const before = (await page.locator('.cell.heart').boundingBox())!;
  await page.setViewportSize({ width: width - 40, height: height - 90 });
  await expect.poll(async () => (await page.locator('.cell.heart').boundingBox())!.height).toBeLessThan(before.height);
  await calm(page);
  await expect(heart(page, 2)).toBeVisible();
  await noSideways(page);
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width, height });
  await calm(page);
  await expect(page.locator('.cell.heart')).toHaveCount(0);
});

test('what is selected in a formula stays selected when it is laid out again', async ({ page }) => {
  await page.goto('/new');
  await words(page, 'A formula').click();
  const field = page.getByRole('textbox', { name: 'Formula' });
  const long = '(free (dissolve (warp (noise 2.4 31) (veins 2.4 88) 0.3) (shell 3.2 24 3) 0.4))';
  await field.fill(long);
  await field.press('ControlOrMeta+a');
  const chosen = () => field.evaluate((f: HTMLTextAreaElement) => ({ lines: f.value.split('\n').length, all: f.selectionStart === 0 && f.selectionEnd === f.value.length }));
  const before = await chosen();
  expect(before.all).toBe(true);
  await page.setViewportSize({ width: 800, height: 900 }); // one column, and wider than either
  await expect.poll(async () => (await chosen()).lines).not.toBe(before.lines);
  expect((await chosen()).all).toBe(true);
});

test('images are imagined from words, and an evolution begins with them', async ({ page, refusals }) => {
  await keeper(page);
  refusals.push('/api/words');
  await page.goto('/new');
  await words(page, 'Words').click();
  await expect(page.locator('.pool .cell')).toHaveCount(0);
  await expect(words(page, 'Begin')).toBeDisabled();
  await expect(words(page, 'Imagine it')).toBeDisabled();
  const said = page.getByLabel('Describe what you would like to see');
  await said.fill('nonsense');
  await words(page, 'Imagine it').click();
  await expect(page.locator('.origins')).toContainText('Nothing grew from these words.');
  await said.fill('bronze coral at dusk');
  await said.press('Enter');
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await expect(page.locator('.origins')).not.toContainText('Nothing grew');
  expect(await colours(page, '.pool canvas')).toBeGreaterThan(20);
  await noSideways(page);
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  await expect(page.getByLabel('What should change?')).toHaveCount(0);
  await words(page, 'Choose image 1').click();
  await words(page, 'Keep the form').click();
  const change = page.getByLabel('What should change?');
  await change.fill('more blue');
  await noSideways(page);
  const asked = page.waitForRequest((r) => r.url().endsWith('/api/words'));
  await change.press('Enter');
  expect((await asked).postDataJSON()).toMatchObject({ text: 'more blue', keep: ['form'] });
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await words(page, 'Choose image 1').click();
  await expect(change).toHaveValue('');
});

test('what one looks for is said in words, corrected, and sorts the next generation', async ({ page, refusals }) => {
  await keeper(page);
  refusals.push('/look-for');
  await page.goto('/new');
  await words(page, 'Words').click();
  await page.getByLabel('Describe what you would like to see').fill('bronze coral at dusk');
  await words(page, 'Imagine it').click();
  await expect(page.locator('.pool .cell')).toHaveCount(12);
  await words(page, 'Begin').click();
  await page.getByRole('link', { name: 'What I look for' }).click();
  const said = page.getByLabel('What I look for');
  await expect(words(page, 'Look for this')).toHaveCount(0);
  await said.fill('hello');
  await said.press('Enter');
  await expect(page.getByRole('alert')).toContainText('I found nothing to look for');
  await said.fill('cold, calm, nothing symmetrical');
  await words(page, 'Look for this').click();
  await expect(page.locator('.wishes b')).toHaveText(['Cold', 'Calm', 'Not symmetrical']);
  await words(page, 'Remove: Calm').click();
  const cold = page.getByRole('listitem', { name: 'Cold' });
  await words(cold, 'Always').click();
  await expect(words(cold, 'Always')).toHaveAttribute('aria-pressed', 'true');
  await noSideways(page);
  await page.reload();
  await expect(page.locator('.wishes b')).toHaveText(['Cold', 'Not symmetrical']);
  await expect(words(cold, 'Always')).toHaveAttribute('aria-pressed', 'true');
  await expect(said).toHaveValue('cold, calm, nothing symmetrical');
  await back(page, 'Back to the images').click();
  const looked = page.waitForResponse('**/marks');
  await breed(page, 1, 2);
  expect(Object.keys((await looked).request().postDataJSON().images).length).toBeGreaterThan(5);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).toHaveCount(12);
  await page.getByRole('link', { name: 'What I look for' }).click();
  // each is there for what it is: the picture that was judged is the one of this image
  const warm = page.getByRole('region', { name: 'Warm' }).locator('canvas');
  await expect(warm.first()).toBeVisible();
  const redder = (c: HTMLCanvasElement): number => {
    const p = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i < p.length; i += 4) sum += p[i]! - p[i + 2]!;
    return (sum / p.length) * 4;
  };
  for (const c of await warm.all()) await expect.poll(() => c.evaluate(redder)).toBeGreaterThan(-6);
  await noSideways(page);
});

test('images made from a photo are judged by Claude only once one agrees', async ({ page }) => {
  await keeper(page);
  await page.goto('/new');
  await words(page, 'A photo').click();
  await Promise.all([page.waitForResponse('**/api/photos'), page.locator('input[type=file]').setInputFiles(PHOTO)]);
  await expect(words(page, 'Begin')).toBeEnabled();
  await words(page, 'Begin').click();
  const look = page.getByRole('link', { name: 'What I look for' });
  await look.click();
  await page.getByLabel('What I look for').fill('cold');
  await page.getByLabel('What I look for').press('Enter');
  const allowed = page.getByRole('switch', { name: 'Let Claude see them' });
  await expect(allowed).not.toBeChecked();
  let judged = 0;
  page.on('request', (r) => void (r.url().endsWith('/marks') && judged++));
  await back(page, 'Back to generation 1').click();
  await breed(page, 1);
  await expect(page.getByRole('region', { name: 'Generation 2' }).locator('.cell')).not.toHaveCount(0);
  expect(judged).toBe(0);
  await look.click();
  await allowed.click();
  await expect(allowed).toBeChecked();
  await noSideways(page);
  await back(page, 'Back to generation 2').click();
  await breed(page, 1);
  await expect(page.getByRole('region', { name: 'Generation 3' }).locator('.cell')).not.toHaveCount(0);
  expect(judged).toBeGreaterThan(0);
});

/** A device whose sheet takes files, which are noted. The first of `refusals` calls come too late after the touch. */
const sheet = (page: Page, refusals = 0) =>
  page.addInitScript((late) => {
    const shared: string[] = [];
    let left = late;
    Object.assign(window, { shared });
    navigator.canShare = (what) => !!what?.files?.length;
    navigator.share = async (what) => {
      if (left-- > 0) throw new DOMException('too late', 'NotAllowedError');
      shared.push(...what!.files!.map((f) => `${f.name} ${f.type} ${f.size > 500}`));
      Object.assign(window, { last: what!.files![0] });
    };
  }, refusals);
const sharedFrom = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { shared: string[] }).shared);

/** What shares, below the formats. A phone says that it saves too. */
const share = (page: Page) => menu(page).locator('.taking').getByRole('button', { name: /^(Share|Save or share)$/ });

test('an image is handed to the device to be shared, in the format one chooses', async ({ page }) => {
  await sheet(page);
  await begin(page);
  await enlarge(page, 2);
  await page.getByRole('textbox', { name: 'Name' }).fill('Tide pool');
  const shape = async (): Promise<number> => {
    await calm(page);
    const { width, height } = (await page.locator('.cell.heart').boundingBox())!;
    return width / height;
  };
  expect(await shape()).toBeCloseTo(1.3, 1);
  await act(page, 'Share', 'Share');
  await words(page, 'Phone').click();
  await expect.poll(shape).toBeCloseTo(1290 / 2796, 1); // one sees what it will be
  await share(page).click();
  await expect.poll(() => sharedFrom(page)).toEqual(['Tide pool.jpg image/jpeg true']);
  await noSideways(page);
});

test('when the image was not ready in time, one more touch shares it', async ({ page }) => {
  await sheet(page, 1);
  await begin(page);
  await enlarge(page, 2);
  await act(page, 'Share', 'Share');
  await share(page).click();
  await words(page, 'Ready. Share it').click();
  await expect.poll(() => sharedFrom(page)).toHaveLength(1);
  await expect(share(page)).toBeVisible();
});

test('a browser that cannot share offers the download alone', async ({ page }) => {
  await begin(page);
  await enlarge(page, 2);
  await act(page, 'Share');
  await expect(words(page, 'Download')).toBeVisible();
  await expect(share(page)).toHaveCount(0);
});

test('an image made from a photo says that it shows it before it is shared', async ({ page }) => {
  await keeper(page);
  await sheet(page);
  await page.goto('/new');
  await words(page, 'A photo').click();
  await Promise.all([page.waitForResponse('**/api/photos'), page.locator('input[type=file]').setInputFiles(PHOTO)]);
  await page.waitForResponse('**/api/first');
  await words(page, 'Begin').click();
  await expect(page.getByRole('region', { name: 'Generation 1' }).locator('.cell')).toHaveCount(12);
  await enlarge(page, 1);
  await act(page, 'Share', 'Share');
  expect(await sharedFrom(page)).toEqual([]);
  await expect(page.getByText('It shows your photo to whoever you share it with.')).toBeVisible();
  await expect(page.getByRole('switch', { name: 'Add Imogene’s address when shared' })).toHaveCount(0);
  await share(page).click();
  await expect.poll(() => sharedFrom(page)).toHaveLength(1);
});

/** What was last shared, as the light of its points: those of the upper half, and those of the corner that is signed. */
const lastShared = (page: Page): Promise<{ above: number[]; corner: number[] }> =>
  page.evaluate(async () => {
    const image = await createImageBitmap((window as unknown as { last: File }).last);
    const { width, height } = image;
    const g = new OffscreenCanvas(width, height).getContext('2d')!;
    g.drawImage(image, 0, 0);
    const light = (x: number, y: number, w: number, h: number): number[] => [...g.getImageData(x, y, w, h).data].filter((_, i) => i % 4 === 1);
    return { above: light(0, 0, width, 40), corner: light(Math.round(width * 0.8), Math.round(height * 0.94), Math.round(width * 0.2), Math.round(height * 0.06)) };
  });
const apart = (a: number[], b: number[]): number => a.filter((v, i) => Math.abs(v - b[i]!) > 25).length;

test('a shared image carries our address, unless one turns that off', async ({ page }) => {
  await sheet(page);
  await begin(page);
  await onItsPage(page, 2);
  await act(page, 'Share', 'Share');
  const signs = page.getByRole('switch', { name: 'Add Imogene’s address when shared' });
  await expect(signs).toBeChecked();
  await share(page).click();
  await expect.poll(() => sharedFrom(page)).toHaveLength(1);
  const signed = await lastShared(page);
  await signs.click();
  await share(page).click();
  await expect.poll(() => sharedFrom(page)).toHaveLength(2);
  const plain = await lastShared(page);
  expect(apart(signed.above, plain.above)).toBe(0);
  expect(apart(signed.corner, plain.corner)).toBeGreaterThan(300);
  await page.reload();
  await act(page, 'Share', 'Share');
  await expect(signs).not.toBeChecked();
  await noSideways(page);
});

test('one goes back from an image that is kept to where it was opened', async ({ page }) => {
  // from its address alone, to the evolution
  await begin(page);
  await onItsPage(page, 2);
  await back(page, 'Back to the image').click();
  await expect(heart(page, 2)).toBeVisible();
  await page.goto('/playground');
  await words(page, 'Keep').click();
  const home = back(page, 'Back to the playground');
  await expect(home).toBeVisible();
  await page.reload(); // which changes nothing to that
  await home.click();
  await expect(page).toHaveURL(/playground$/);
  // it went back, and did not add a page: the one after is still there
  await page.goForward();
  await expect(home).toBeVisible();
  await noSideways(page);
});

test('both languages are shown, and which one is spoken', async ({ page }) => {
  await page.goto('/');
  const spoken = page.getByRole('banner').getByRole('group').getByRole('button', { pressed: true });
  await expect(spoken).toHaveText('EN');
  await words(page, 'Français').click();
  await expect(spoken).toHaveText('FR');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await spoken.click(); // the one that is spoken already changes nothing
  await expect(spoken).toHaveText('FR');
  await page.reload();
  await expect(spoken).toHaveText('FR');
  await noSideways(page);
  await words(page, 'English').click();
  await expect(spoken).toHaveText('EN');
});
