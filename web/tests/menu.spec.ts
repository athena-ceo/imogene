// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// One menu for everything: an object offers the same acts, in the same order, wherever it is touched.
import type { Page } from '@playwright/test';
import type { Living } from '../src/ecosystem/near/living';
import type { Visit } from '../src/ecosystem/near/visit';
import { ACTS, OFFERS, type Act, type Sort } from '../src/menu/acts';
import type { Words } from '../src/words';
import { act, acts, called, expect, keeper, meet, menu, noSideways, test, words } from './watched';

declare const living: Pick<Living, 'chronicle' | 'pace'> & { visit: Visit | null };

const HERE = 'Wear another image here';
type Offer = [act: string, ...ways: string[]];
/** What the one table of acts says of a sort of object, in the words of the screen. */
async function all(page: Page, sort: Sort): Promise<Offer[]> {
  const say = await page.evaluate(async () => {
    const { acts, ways } = ((await import(/* @vite-ignore */ `${'/src'}/words.ts`)) as { LANGUAGES: { en: Words } }).LANGUAGES.en.menu;
    return { acts, ways };
  });
  const offers = OFFERS[sort] as Partial<Record<Act, readonly string[]>>;
  const names = say.ways[sort] as Partial<Record<Act, Record<string, string>>>;
  return ACTS.flatMap((a) => (offers[a] ? [[say.acts[a], ...(offers[a].length > 1 ? offers[a].map((way) => names[a]![way]!) : [])] as Offer] : []));
}
/** What the menu that is open offers. The way that belongs to the place is not the object's. */
async function offers(page: Page): Promise<Offer[]> {
  await expect(menu(page)).toBeVisible();
  const folded = words(menu(page), 'Unfold the menu');
  if (await folded.isVisible()) await folded.click();
  const found: Offer[] = [];
  // by their place, as « Keep » becomes « Let go » as soon as the page knows that it is kept
  const all = menu(page).locator('.acts-of > span > *');
  for (let k = 0; k < (await all.count()); k++) {
    const name = (await all.nth(k).textContent())!;
    const open = await all.nth(k).getAttribute('aria-expanded');
    const opens = open !== null;
    if (open === 'false') await all.nth(k).click();
    const ways = opens ? await menu(page).locator('.ways-of > *').allTextContents() : [];
    // what lives is not looked at where it is, but where it moves: the same act, called after what one will see
    found.push([name === 'Let go' ? 'Keep' : name.replace(/^See it \w+$/, 'Look'), ...ways.filter((w) => w !== HERE)]);
  }
  await noSideways(page);
  return found;
}
/** It is the same menu in each of these places. */
async function same(page: Page, sort: Sort, places: Record<string, () => Promise<unknown>>): Promise<void> {
  for (const [place, go] of Object.entries(places)) {
    await go();
    // what wears a photo can wear something else: that is of the place, not of the photo
    const its = (await offers(page)).filter(([name]) => sort !== 'photo' || name !== 'Change');
    expect(its, place).toEqual(await all(page, sort));
  }
}

// this browser has nothing to share with, and what is not possible anywhere is not offered
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Object.assign(navigator, { canShare: () => true, share: async () => undefined }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('an image offers the same everywhere', async ({ page }) => {
  const [image] = await keeper(page, 'Low tide', 'Old moss');
  const { free } = await (await page.request.get('/api/island')).json();
  await page.request.put('/api/island/sky', { data: { kept: free[0] } });
  await page.request.put('/api/island/sea', { data: { own: 'shell' } });
  await same(page, 'image', {
    'kept, on its page': () => page.goto(`/keep/${image}`),
    'in its evolution': async () => {
      const [evolution] = await (await page.request.get('/api/evolutions')).json();
      await page.goto(`/evolution/${evolution.id}?image=${image}`);
    },
    'not kept yet': async () => {
      await page.goto('/new');
      await words(page, 'Begin').click();
      await words(page, 'Look closer at image 5').click();
      await expect(acts(page, 'Keep')).toBeVisible();
    },
    'worn by the island': () => page.goto('/garden/island?place=sky'),
    'looking for a place there': () => page.goto(`/garden/island?image=${image}`),
    'one of Imogene’s own': () => page.goto('/garden/island?place=sea'),
    'grown with the island': async () => {
      await page.request.delete(`/api/kept/${free[1]}`);
      await page.goto('/garden/island?place=moss');
      await expect(menu(page)).toContainText('Worn here');
    },
  });
});

test('a creature offers the same everywhere, on the island too', async ({ page }) => {
  await keeper(page);
  await same(page, 'creature', {
    'one of the first': () => page.goto('/garden/menagerie?creature=Pip'),
    'a young one, not kept yet': async () => {
      await act(page, 'Breed', 'See its young');
      const litter = page.getByRole('region', { name: 'Creatures', exact: true }).locator('.cell .look');
      await expect(litter).toHaveCount(6); // until they are born, those of the beach are still listed
      await litter.nth(1).click();
      await expect(acts(page, 'Keep')).toBeVisible();
    },
    'in its family tree': async () => {
      await act(page, 'Keep');
      await expect(acts(page, 'Let go')).toBeVisible();
      await act(page, 'Family', 'Its family tree');
      await expect(page).toHaveURL(/descent/);
    },
    'alive on the island': async () => {
      await page.goto('/garden/island/life');
      await words(page.getByRole('dialog'), 'Put them ashore').click();
      await page.evaluate(() => void (living.pace.above = 4000));
      await page.waitForFunction(() => living.chronicle.now > 600);
      await page.evaluate(() => void (living.pace.above = 1));
      await meet(page);
    },
  });
});

test('photos, portraits, symbionts, corals, plants and reefs have what makes sense for them, in the same order', async ({ page }) => {
  await keeper(page);
  const photo = await (await page.request.post('/api/photos', { multipart: { file: { name: 'one.jpg', mimeType: 'image/jpeg', buffer: await (await page.request.get('/sample.jpg')).body() } } })).json();
  await same(page, 'photo', {
    'among one’s own': async () => {
      await page.goto('/garden/kept');
      await words(page, 'Your photo 1').click();
    },
    'worn by the island': async () => {
      await page.goto('/garden/island?place=moss');
      await act(page, 'Change', HERE);
      await words(menu(page), 'Your photo 1').click();
      await called(page, 'Your photo');
    },
  });
  expect(photo.id).toBeTruthy();
  await page.goto('/garden/portrait?creature=Pip');
  await words(page, 'Take a snapshot').click();
  await page.getByRole('link', { name: 'Open the album' }).click();
  await page.locator('.hung').getByRole('link').click();
  expect(await offers(page)).toEqual(await all(page, 'portrait'));
  // the album knows who sat, and leads there
  await act(page, 'Family');
  await expect(page).toHaveURL(/menagerie\?creature=/);
  await called(page, 'Pip');
  await page.goto('/garden/menagerie?rooted=brain');
  expect(await offers(page)).toEqual(await all(page, 'rooted'));
  await page.goto('/garden/menagerie?rooted=palm');
  expect(await offers(page)).toEqual(await all(page, 'plant'));
  await page.request.post('/api/pond/living', { data: { urge: 'rest', formula: '(if (> danger 0.1) hurt tired)' } });
  await page.goto('/pond');
  await page.locator('.symbiont').click();
  expect(await offers(page)).toEqual(await all(page, 'symbiont'));
  await page.goto('/garden/island/life');
  await words(page.getByRole('dialog'), 'Put them ashore').click();
  await page.evaluate(() => void (living.pace.above = 4000));
  await page.waitForFunction(() => living.chronicle.now > 2600);
  await page.evaluate(() => void (living.pace.above = 1));
  await words(page, 'See a reef').click();
  expect(await offers(page)).toEqual(await all(page, 'reef'));
});

test('what is let go comes back as it was, and what cannot come back is asked about first', async ({ page }) => {
  const [image] = await keeper(page, 'Low tide');
  const kept = async () => (await (await page.request.get('/api/kept')).json()).map((k: { name: string }) => k.name);
  await page.request.put('/api/island/sky', { data: { kept: (await (await page.request.get('/api/kept')).json())[0].kept } });
  await page.goto(`/keep/${image}`);
  await act(page, 'Let go');
  await expect(menu(page)).toContainText('Low tide is no longer in your garden.');
  expect(await kept()).toEqual([]);
  await words(page, 'Bring it back').click();
  await expect(acts(page, 'Let go')).toBeVisible();
  expect(await kept()).toEqual(['Low tide']);
  await page.goto('/garden/island?place=sky'); // where it was
  await called(page, 'Low tide');
});
