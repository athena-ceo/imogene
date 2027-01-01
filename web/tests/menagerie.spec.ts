// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menagerie in someone's garden: creatures are dressed, bred and kept, and are still there on return.
import type { Page } from '@playwright/test';
import founders from '../src/creatures/founders.json' with { type: 'json' };
import { act, acts, back, called, expect, keeper, menu, noSideways, part, test, words } from './watched';

const FIRST = 19; // creatures that everyone begins with

const creatures = (page: Page) => page.getByRole('group', { name: 'Creatures' }).getByRole('button');
const open = async (page: Page, path = '/garden/menagerie'): Promise<void> => {
  await page.goto(path);
  await expect(page.locator('.sea canvas')).toBeVisible();
};
/** Another creature: on a phone, the menu that is open stands in front of their names. */
const choose = async (page: Page, name: string): Promise<void> => {
  if (await menu(page).isVisible()) await words(menu(page), 'Close').click();
  await creatures(page).getByText(name, { exact: true }).click();
  await called(page, name);
};
/** All the genes of the one that is open, as they are written. */
const genesOf = async (page: Page): Promise<string> => {
  await act(page, 'Inside', 'Its genes');
  return (await menu(page).locator('pre').last().textContent())!;
};
/** What is said of its skin. */
const wears = async (page: Page, what: string): Promise<void> => {
  await act(page, 'Change', 'Its skin');
  await expect(menu(page).getByText(what)).toBeVisible();
};

test('the menagerie is on the way, and has creatures from the start', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden');
  await part(page, 'Creatures').click();
  await expect(page).toHaveURL(/garden\/menagerie$/);
  await expect(creatures(page)).toHaveCount(FIRST);
  await noSideways(page);
  await choose(page, 'Quintet');
  await act(page, 'Inside', 'Its genes');
  await expect(menu(page).getByRole('link', { name: 'After Opabinia' })).toBeVisible();
  await noSideways(page);
  await page.keyboard.press('Escape'); // what is open in the menu, then the menu
  await expect(menu(page).locator('pre')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
});

test('a creature wears an image of the garden, still does on return, and has its first skin back', async ({ page }) => {
  const [image] = await keeper(page, 'Low tide', 'Old moss');
  await open(page);
  await choose(page, 'Hundred');
  await act(page, 'Change', 'Its skin');
  await expect(menu(page).locator('.row-of')).toHaveCount(2);
  await expect(menu(page).locator('.row-of').first()).toHaveAccessibleName('Yours');
  await noSideways(page);
  await words(menu(page), 'Low tide').click();
  await expect(words(menu(page), 'Low tide')).toHaveAttribute('aria-pressed', 'true');
  await expect(menu(page).getByText('Wears “Low tide”')).toBeVisible();
  await page.reload();
  await wears(page, 'Wears “Low tide”');
  // what it wears stays its own when it leaves the garden, and is no longer offered
  const kept = (await (await page.request.get('/api/kept')).json()).find((k: { id: string }) => k.id === image).kept;
  await page.request.delete(`/api/kept/${kept}`);
  await page.reload();
  await wears(page, 'In a skin of its own');
  await act(page, 'Change', 'Its skin');
  await expect(menu(page).getByRole('group', { name: 'Yours' }).getByRole('button')).toHaveCount(1);
  await words(menu(page), 'Put its first skin back').click();
  await expect(words(menu(page), 'Overlapping scales')).toHaveAttribute('aria-pressed', 'true');
});

test('an image that is kept, made from a photo, is given to a creature', async ({ page }) => {
  await keeper(page);
  await open(page, '/garden/menagerie?creature=Sail');
  await act(page, 'Change', 'Its skin');
  await menu(page).getByRole('link', { name: 'Make one from a photo' }).click();
  await expect(page).toHaveURL(/\?from=photo$/);
  await expect(page.locator('[data-origin=photo]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('input[type=file]').first().setInputFiles('public/sample.jpg');
  await expect(words(page, 'Add a second photo')).toBeVisible();
  await words(page, 'Begin').click();
  await expect(page).toHaveURL(/evolution\//);
  const { generation } = await (await page.request.get(`/api/evolutions/${new URL(page.url()).pathname.split('/')[2]}`)).json();
  const { id } = generation.images.find((i: { formula: string }) => /\bphoto\b/.test(i.formula));
  await page.goto(`/keep/${id}`);
  await page.getByRole('textbox', { name: 'Name' }).fill('Tabby');
  await act(page, 'Keep');
  await act(page, 'Place', 'On a creature');
  await expect(page.getByText('Choose a creature to wear “Tabby”.')).toBeVisible();
  await noSideways(page);
  await choose(page, 'Hundred');
  await wears(page, 'Wears “Tabby”');
  await page.reload();
  await wears(page, 'Wears “Tabby”');
  // nobody else is dressed in it
  await choose(page, 'Sail');
  await wears(page, 'Wears “Coral cells”');
});

test('a photo is worn as it is, by a creature then on the island, and stays out of what is kept', async ({ page }) => {
  await keeper(page);
  await open(page, '/garden/menagerie?creature=Sail');
  await act(page, 'Change', 'Its skin');
  const photos = menu(page).getByRole('group', { name: 'Your photos' });
  await menu(page).locator('input[type=file]').setInputFiles('public/sample.jpg');
  await expect(menu(page).getByText('Wears “Your photo”')).toBeVisible();
  await expect(words(photos, 'Your photo 1')).toHaveAttribute('aria-pressed', 'true');
  await noSideways(page);
  await words(menu(page), 'Put its first skin back').click();
  await expect(menu(page).getByText('Wears “Coral cells”')).toBeVisible();
  await words(photos, 'Your photo 1').click();
  await expect(menu(page).getByText('Wears “Your photo”')).toBeVisible();
  await page.reload();
  await wears(page, 'Wears “Your photo”');
  await open(page, '/garden/island?place=moss');
  await called(page, 'Grown with the island'); // not without being asked
  await act(page, 'Change', 'Wear another image here');
  await words(photos, 'Your photo 1').click();
  await called(page, 'Your photo');
  await noSideways(page);
  await page.reload();
  await act(page, 'Change'); // which is all there is to change about a photo there
  await expect(words(photos, 'Your photo 1')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/garden/kept');
  await expect(words(page, 'Your photo 1')).toBeVisible();
  await expect(page.getByText('You haven’t kept an image yet.')).toBeVisible();
});

test('young are bred, are the same when the page is loaded again, and one is kept with its parent', async ({ page }) => {
  await keeper(page);
  await open(page);
  await choose(page, 'Pip');
  await act(page, 'Breed', 'See its young');
  await expect(page.getByRole('heading', { name: 'Young of Pip' })).toBeVisible();
  await expect(creatures(page)).toHaveCount(6);
  await noSideways(page);
  const names = await creatures(page).allTextContents();
  expect(new Set(names).size).toBe(6);
  for (const name of names) expect(name).toMatch(/^\p{Lu}\p{Ll}+ [\p{Ll}-]+$/u); // two words, and no number
  const third = names[2]!;
  await choose(page, third);
  const genes = await genesOf(page);
  await page.reload();
  expect(await genesOf(page)).toBe(genes);
  expect(await page.locator('.names button').allTextContents()).toEqual(names); // on a phone, the menu hides them
  await act(page, 'Keep');
  await expect(acts(page, 'Let go')).toBeVisible();
  await back(page, 'Back to the menagerie').click();
  await words(menu(page), 'Close').click(); // the menu that it was opened from is found again
  await expect(creatures(page)).toHaveCount(FIRST + 1);
  await choose(page, third);
  expect(await genesOf(page)).toBe(genes);
  const { creatures: all } = await (await page.request.get('/api/creatures')).json();
  const [pip, child] = ['Pip', third].map((name) => all.find((c: { name: string }) => c.name === name));
  expect(child.parents).toEqual([pip.id]);
});

test('some young take in what waits in the pond: none, a few or many', async ({ page }) => {
  await keeper(page);
  for (const [urge, formula] of [['', '(add 0.4 (mul 1.2 (wave (mul along 3))))'], ['rest', '(if (> danger 0.1) hurt tired)'], ['eat', '(max hunger age)']]) await page.request.post('/api/pond/living', { data: { urge, formula } });
  await open(page);
  await choose(page, 'Pip');
  await act(page, 'Breed', 'See its young');
  await expect(creatures(page)).toHaveCount(6);
  const share = page.getByRole('group', { name: 'Young that take something in from the pond' });
  await expect(words(share, 'A few')).toHaveAttribute('aria-pressed', 'true');
  await noSideways(page);
  const taken = async (): Promise<number> => {
    let n = 0;
    for (const name of await creatures(page).allTextContents()) {
      await choose(page, name);
      n += await menu(page).getByText(/^.*It took in “.+”, from the pond/).count();
      await words(menu(page), 'Close').click();
    }
    return n;
  };
  await words(share, 'Many').click();
  await expect(words(share, 'Many')).toHaveAttribute('aria-pressed', 'true');
  await expect(words(share, 'None')).toBeEnabled();
  expect(await taken()).toBeGreaterThanOrEqual(2); // one of the three may not come through
  await words(share, 'None').click();
  await expect(words(share, 'Many')).toBeEnabled();
  expect(await taken()).toBe(0);
});

test('a creature is renamed, after its looks or in one’s own words', async ({ page }) => {
  await keeper(page);
  const { skin: _, ...genes } = founders.find((f) => f.name === 'Longneck')!.creature;
  await page.request.post('/api/creatures', { data: { genes: { ...genes, pace: 0.8 }, name: 'Longneck 3.2.5', skin: { own: 'Coral cells' }, parents: [], kept: true } });
  await open(page);
  await choose(page, 'Longneck 3.2.5');
  const field = menu(page).getByRole('textbox', { name: 'Name' });
  await expect(field).toHaveValue('Longneck 3.2.5');
  await field.focus();
  await words(menu(page), 'Another name').click();
  await expect(field).toHaveValue(/ (long|swan)-neck$/);
  const proposed = await field.inputValue();
  await words(menu(page), 'Another name').click();
  await expect(field).not.toHaveValue(proposed);
  await noSideways(page);
  await field.press('Enter');
  await called(page, / (long|swan)-neck$/);
  await field.fill('  Nessie ');
  await field.press('Enter');
  await called(page, 'Nessie');
  await page.reload();
  await called(page, 'Nessie');
});

test('two are crossed', async ({ page }) => {
  await keeper(page);
  await open(page);
  await choose(page, 'Reverie');
  await act(page, 'Breed', 'Cross with another…');
  await expect(page.getByText('Choose the other creature.')).toBeVisible();
  await words(menu(page), 'Pip').click();
  await expect(page.getByRole('heading', { name: 'Young of Reverie and Pip' })).toBeVisible();
  await expect(page.getByText('Their body plans differ.')).toHaveCount(0); // both are jointed
  await expect(creatures(page)).toHaveCount(6);
});

test('two with different body plans are crossed, and one is told what comes of it', async ({ page }) => {
  await keeper(page);
  await open(page);
  await choose(page, 'Hundred');
  await act(page, 'Inside', 'Its genes');
  await expect(menu(page)).toContainText('Many segments, one after the other, with a pair of legs on each.');
  await act(page, 'Breed', 'Cross with another…');
  await words(menu(page), 'Prowler').click();
  await expect(page.getByText('Their body plans differ.')).toBeVisible();
  await expect(creatures(page)).toHaveCount(6);
});

test('young that nobody has parents for lead back to the menagerie', async ({ page }) => {
  await keeper(page);
  await open(page, '/garden/menagerie?young=nobody&seed=4');
  await expect(page).toHaveURL(/garden\/menagerie$/);
  await expect(creatures(page)).toHaveCount(FIRST);
});

const relatives = (page: Page) => page.locator('.lineal').getByRole('button');

test('the descent of a creature: its family, those let go among them, and the way back', async ({ page }) => {
  await keeper(page);
  // a small family: Pip, then two generations, the middle one let go
  const { skin: _, ...genes } = founders.find((f) => f.name === 'Pip')!.creature;
  const born = async (name: string, more: object): Promise<string> => (await (await page.request.post('/api/creatures', { data: { genes, name, skin: { own: 'Coral cells' }, ...more } })).json()).id;
  const pip = await born('Pip', { founder: 'Pip' });
  const middle = await born('Pip 2', { parents: [pip], kept: false });
  await born('Pip 2.1', { parents: [middle], genes: { ...genes, pace: genes.pace * 0.9 } });
  await open(page);
  await choose(page, 'Pip 2.1');
  await act(page, 'Family', 'Its family tree');
  await expect(page.getByRole('heading', { name: 'Where Pip 2.1 comes from' })).toBeVisible();
  await expect(relatives(page)).toHaveCount(3);
  await expect(acts(page, 'Breed')).toBeInViewport({ ratio: 1 }); // the tree scrolls, not the page
  await expect(page.locator('.lineal img')).toHaveCount(3);
  await noSideways(page);
  await relatives(page).getByText('Pip 2', { exact: true }).click();
  await expect(page.getByText('No longer in the menagerie')).toBeVisible();
  await page.reload();
  await act(page, 'Keep');
  await expect(page.getByText('No longer in the menagerie')).toHaveCount(0);
  await page.getByRole('button', { name: 'Pip', exact: true }).last().click();
  await expect(page.getByText('One of the first creatures')).toBeVisible();
  await act(page, 'Breed', 'See its young');
  await expect(page.getByRole('heading', { name: 'Young of Pip' })).toBeVisible();
  await page.goto('/garden/descent?creature=nobody');
  await expect(page).toHaveURL(/garden\/menagerie$/);
});

test('one is let go and brought back, and so are the first ones', async ({ page }) => {
  await keeper(page);
  await open(page);
  await choose(page, 'Sail');
  await act(page, 'Let go');
  await expect(page.getByText('Sail is no longer in your menagerie.')).toBeVisible();
  await expect(creatures(page)).toHaveCount(FIRST - 1);
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await called(page, 'Sail');
  await act(page, 'Let go');
  await expect(acts(page, 'Keep')).toBeVisible();
  await words(menu(page), 'Close').click();
  await page.reload();
  await page.getByRole('button', { name: 'Bring the first ones back' }).click();
  await expect(creatures(page)).toHaveCount(FIRST);
});

const speak = (page: Page) => page.locator('form.speak');
const learning = (page: Page) => page.getByRole('img', { name: / is learning to walk$/ });

test('creatures come of words: they learn to walk, one is kept in its own skin, and then changed in words', async ({ page }) => {
  test.slow(); // each one learns to walk
  await keeper(page);
  await open(page);
  await words(page, 'Describe a creature').click();
  await expect(page.getByRole('textbox', { name: 'Describe a creature' })).toBeFocused();
  await noSideways(page);
  await words(page, 'A shy tortoise with too many legs, covered in moss').click();
  await page.getByRole('textbox').fill('two quick tortoises');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '“two quick tortoises”' })).toBeVisible();
  await expect(learning(page).first()).toBeVisible();
  await expect(creatures(page)).toHaveCount(2, { timeout: 90_000 });
  await expect(learning(page)).toHaveCount(0);
  await noSideways(page);
  await choose(page, 'Hush');
  await wears(page, 'In a skin of its own');
  await noSideways(page);
  await act(page, 'Keep');
  await expect(acts(page, 'Let go')).toBeVisible();
  const genes = await genesOf(page);
  let lessons = 0;
  page.on('request', (r) => void (r.method() === 'PUT' && r.url().endsWith('/lesson') && lessons++));
  await page.reload(); // nobody is asked again, nor learns again, and it is known
  await expect(menu(page)).toBeVisible({ timeout: 90_000 });
  expect(await genesOf(page)).toBe(genes);
  await expect(acts(page, 'Let go')).toBeVisible();
  await words(menu(page), 'Close').click();
  await expect(creatures(page)).toHaveCount(2);
  expect(lessons).toBe(0);
  await back(page, 'Back to the menagerie').click();
  await expect(creatures(page)).toHaveCount(FIRST + 1);
  await choose(page, 'Hush');
  expect(await genesOf(page)).toBe(genes);
  // its relatives descend from it, and wear its skin unless they were told otherwise
  await act(page, 'Change', 'Say what should change');
  await menu(page).getByRole('textbox', { name: 'What should change in Hush?' }).fill('a quick tortoise, all ears');
  await noSideways(page);
  await words(menu(page), 'Imagine it').click();
  await expect(page.getByRole('heading', { name: 'Hush: “a quick tortoise, all ears”' })).toBeVisible();
  await expect(creatures(page)).toHaveCount(2, { timeout: 90_000 });
  await choose(page, 'Hush');
  await act(page, 'Keep');
  await act(page, 'Family', 'Its family tree');
  await expect(page.locator('.lineal').getByRole('button')).toHaveCount(2);
});

test('one hears how far they have come, and who never learns to walk', async ({ page }) => {
  test.slow(); // each one learns to walk
  await keeper(page);
  await open(page);
  await words(page, 'Describe a creature').click();
  await page.getByRole('textbox').fill('two quick tortoises and a statue');
  await page.keyboard.press('Enter');
  const said = page.locator('p[role=status]'); // and not the sign that the page is at work
  await expect(said).toContainText(/Each one is learning to walk, and comes ashore when it can\.|are walking/); // a quick computer may be further already
  const all = '2 of 3 are walking. Statue never found its feet. Choose one to keep it, or to breed from it.';
  await expect(said).toHaveText(all, { timeout: 90_000 });
  const statue = page.getByRole('img', { name: 'Statue never found its feet.' });
  await expect(statue).toBeVisible();
  await expect(learning(page)).toHaveCount(0);
  await noSideways(page);
  await page.reload();
  await expect(said).toHaveText(all);
  await expect(statue).toBeVisible();
  await words(page, 'Français').click();
  await expect(said).toContainText('2 sur 3 marchent. Statue n’a jamais trouvé son équilibre.');
});

test('words nobody comes of are said to be so, and others can be tried', async ({ page, refusals }) => {
  refusals.push('/api/creatures/words/'); // the address at the end leads nowhere
  await keeper(page);
  await open(page);
  await words(page, 'Describe a creature').click();
  await page.getByRole('textbox').fill('nonsense');
  await words(page, 'Imagine it').click();
  await expect(page.getByRole('alert')).toHaveText('Nobody came of these words. Try to say it differently.');
  await words(page, 'Describe another').click();
  await page.keyboard.press('Escape');
  await expect(speak(page)).toHaveCount(0);
  await page.goto(`/garden/menagerie?words=${crypto.randomUUID()}`);
  await expect(page).toHaveURL(/garden\/menagerie$/);
});

test('a creature says how its body grows, word by word', async ({ page }) => {
  await keeper(page);
  const { skin: _, ...genes } = structuredClone(founders.find((f) => f.name === 'Hundred')!.creature);
  (genes.trunk.limbs[0] as unknown as { rules: unknown }).rules = { raise: ['if', ['>', 'along', 0.3], 1, 1.9] };
  expect((await page.request.post('/api/creatures', { data: { genes, name: 'Mantle', skin: { own: 'Blue cells' }, parents: [], kept: true } })).ok()).toBe(true);
  await open(page);
  await choose(page, 'Hundred');
  await expect(menu(page).getByText('How its body grows')).toHaveCount(0); // it has no rule
  await choose(page, 'Mantle');
  await act(page, 'Inside', 'Its genes');
  await menu(page).getByText('How its body grows').click();
  await expect(menu(page).getByRole('heading', { name: 'How high each leg grows' })).toBeVisible();
  await expect(menu(page).getByText('If a leg is more than 30% of the way back, it grows as high as usual; otherwise, it grows 57° higher than usual.')).toBeVisible();
  await menu(page).locator('.body-rule [data-word]').getByText('along', { exact: true }).click();
  await expect(menu(page).locator('.body-rule').getByRole('status')).toHaveText('along Where it sits, from 0 in front to 1 at the back.');
  await noSideways(page);
});

test('creatures of the sea have their own place, where they are bred, and stay out of the island', async ({ page }) => {
  await keeper(page);
  await open(page);
  const where = page.getByRole('group', { name: 'Where they live' });
  await expect(where.getByRole('button', { name: 'On the beach' })).toHaveAttribute('aria-pressed', 'true');
  await where.getByRole('button', { name: 'Under the sea' }).click();
  await expect(creatures(page)).toHaveCount(13);
  await expect(page.locator('.sea canvas')).toBeVisible();
  await noSideways(page);
  await choose(page, 'Octave');
  await act(page, 'Place', 'On the island');
  await expect(menu(page).getByText('It lives in the sea.')).toBeVisible();
  await act(page, 'Breed', 'Cross with another…');
  await expect(menu(page).getByRole('button', { name: 'Nautilus' })).toBeVisible();
  await expect(menu(page).getByRole('button', { name: 'Hundred' })).toHaveCount(0);
  // its address leads to where it lives
  await page.reload();
  await called(page, 'Octave');
  await expect(creatures(page).filter({ hasText: 'Nautilus' })).toHaveCount(1);
  await act(page, 'Breed', 'See its young');
  await expect(page.getByRole('heading', { name: 'Young of Octave' })).toBeVisible();
  await expect(creatures(page)).toHaveCount(6, { timeout: 60_000 });
});

test('creatures of the air have their own place, where they are bred, and stay out of the island', async ({ page }) => {
  await keeper(page);
  await open(page);
  await page.getByRole('group', { name: 'Where they live' }).getByRole('button', { name: 'In the air' }).click();
  await expect(creatures(page)).toHaveCount(8);
  await expect(page.locator('.sea canvas')).toBeVisible();
  await noSideways(page);
  await choose(page, 'Bumble');
  await act(page, 'Place', 'On the island');
  await expect(menu(page).getByText('It lives in the air.')).toBeVisible();
  await act(page, 'Breed', 'Cross with another…');
  await expect(menu(page).getByRole('button', { name: 'Needle' })).toBeVisible();
  await expect(menu(page).getByRole('button', { name: 'Hundred' })).toHaveCount(0);
  await expect(menu(page).getByRole('button', { name: 'Octave' })).toHaveCount(0);
  // its address leads to where it lives
  await page.reload();
  await called(page, 'Bumble');
  await expect(creatures(page).filter({ hasText: 'Needle' })).toHaveCount(1);
  await act(page, 'Breed', 'See its young');
  await expect(page.getByRole('heading', { name: 'Young of Bumble' })).toBeVisible();
  await expect(creatures(page)).toHaveCount(6, { timeout: 60_000 });
});

test('what stays on the seabed is bred one choice at a time, and can go back', async ({ page }) => {
  await keeper(page);
  await open(page);
  await page.getByRole('group', { name: 'Where they live' }).getByRole('button', { name: 'On the seabed' }).click();
  const seabed = page.getByRole('group', { name: 'What grows on the seabed' });
  await expect(seabed.getByRole('button')).toHaveCount(14);
  const bed = (): Promise<string> => page.evaluate(() => document.documentElement.dataset.bed ?? ''); // without a graphics card, the page says what it would draw
  const line = async (kind: string): Promise<number[]> => ((await (await page.request.get('/api/rooted')).json()) as Record<string, number[]>)[kind] ?? [];
  await words(seabed, 'Kelp').click();
  await called(page, 'Kelp');
  await expect(menu(page)).toContainText('Seaweed, the first of its line');
  await act(page, 'Family', 'The one before it');
  await expect(menu(page).getByRole('status')).toHaveText('It is the first of its line.');
  await act(page, 'Inside');
  await expect(menu(page)).toContainText('Every leaf hangs from a float');
  await noSideways(page);
  await act(page, 'Breed');
  await expect(page.getByRole('heading', { name: 'Young of Kelp' })).toBeVisible();
  for (const births of [1, 2]) {
    await words(seabed, 'Young 2').click();
    await expect.poll(async () => (await line('kelp')).length).toBe(births);
  }
  await noSideways(page);
  const before = page.url();
  await words(seabed, 'Three others').click();
  await expect(page).not.toHaveURL(before);
  await words(seabed, 'Back to the seabed').click();
  await expect(menu(page)).toContainText('Seaweed, 2 births from the first');
  const two = await line('kelp');
  if (process.env.IMAGES === 'off') expect(await bed()).toContain(`kelp ${two.join(' ')},`);
  // it is still there another day, goes back to the first, and comes forward again
  await page.reload();
  await expect(menu(page)).toContainText('2 births from the first');
  await act(page, 'Family', 'Back to the first');
  await expect(menu(page)).toContainText('Seaweed, the first of its line');
  expect(await line('kelp')).toEqual([]);
  await words(menu(page), 'Bring it back').click();
  await expect(menu(page)).toContainText('2 births from the first');
  await act(page, 'Family', 'The one before it');
  await expect(menu(page)).toContainText('1 birth from the first');
  expect(await line('kelp')).toEqual(two.slice(0, 1));
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await expect(seabed.getByRole('button')).toHaveCount(14);
});

test('any two plants of the meadow can be crossed, and the young one keeps both in its name', async ({ page }) => {
  await keeper(page);
  await open(page);
  await page.getByRole('group', { name: 'Where they live' }).getByRole('button', { name: 'In the meadow' }).click();
  const meadow = page.getByRole('group', { name: 'What grows in the meadow' });
  await expect(meadow.getByRole('button')).toHaveCount(16);
  await noSideways(page);
  const line = async (kind: string): Promise<unknown[]> => ((await (await page.request.get('/api/rooted')).json()) as Record<string, unknown[]>)[kind] ?? [];
  await words(meadow, 'Palm').click();
  await called(page, 'Palm');
  await expect(menu(page)).toContainText('Tree, the first of its line');
  await act(page, 'Breed', 'Cross with another…');
  const others = menu(page).getByRole('group', { name: 'Cross with another…' }).getByRole('button');
  await expect(others).toHaveCount(15);
  await expect(meadow).toHaveCount(0); // they are named once
  await noSideways(page);
  await others.filter({ hasText: 'Candle cactus' }).click();
  await expect(page.getByRole('heading', { name: 'Young of Palm and Candle cactus' })).toBeVisible();
  await expect(words(meadow, 'Candle cactus')).toBeDisabled();
  const address = page.url();
  await words(meadow, 'Three others').click();
  await expect(page).not.toHaveURL(address);
  await expect(page).toHaveURL(/mate=candle/);
  await words(meadow, 'Young 2').click();
  // it takes the place of the palm, and its own young come next
  await expect(page.getByRole('heading', { name: 'Young of Palm × candle cactus' })).toBeVisible();
  const [birth] = await line('palm');
  expect(birth).toMatchObject({ mate: { kind: 'candle' } });
  expect(await line('candle')).toEqual([]);
  if (process.env.IMAGES === 'off') await expect.poll(() => page.evaluate(() => document.documentElement.dataset.bed)).toContain('palm candle.');
  await words(meadow, 'Young 1').click();
  await expect.poll(async () => (await line('palm')).length).toBe(2);
  await words(meadow, 'Back to the meadow').click();
  await page.reload();
  await called(page, 'Palm × candle cactus');
  await expect(menu(page)).toContainText('2 births from the first');
  await act(page, 'Inside');
  await expect(menu(page)).toContainText('crossed with: Candle cactus');
  await act(page, 'Family', 'Back to the first');
  await called(page, 'Palm');
  await words(menu(page), 'Bring it back').click();
  await called(page, 'Palm × candle cactus');
  expect((await line('palm'))[0]).toEqual(birth);
  await page.keyboard.press('Escape');
  // it grows on the island too, and nothing that was not bred does
  await page.goto('/garden/island');
  if (process.env.IMAGES === 'off') await expect(page.locator('.sea canvas')).toHaveAttribute('data-planted', /^palm candle\.\S+ \d+$/);
  // a creature that is called for is met on its beach
  await open(page, '/garden/menagerie?creature=Pip');
  await called(page, 'Pip');
});

test('no young one can be chosen until those that replace the last ones have grown', async ({ page }) => {
  await keeper(page);
  await open(page, '/garden/menagerie?rooted=kelp&litter=5');
  const second = words(page.getByRole('group', { name: 'What grows on the seabed' }), 'Young 2');
  await expect(second).toBeEnabled();
  await page.evaluate(() => {
    const told: boolean[] = ((window as unknown as { told: boolean[] }).told = []);
    const look = (): void => {
      const able = ![...document.querySelectorAll<HTMLButtonElement>('.names button')].find((b) => b.textContent === 'Young 2')!.disabled;
      if (told.at(-1) !== able) told.push(able);
    };
    new MutationObserver(look).observe(document.querySelector('.names')!, { subtree: true, childList: true, attributes: true });
    look();
  });
  await second.click();
  await expect.poll(async () => (await (await page.request.get('/api/rooted')).json()).kelp).toHaveLength(1);
  await expect(second).toBeEnabled();
  // able, then not, then able again: in between, a touch would be lost, or choose one that nobody sees yet
  await expect.poll(() => page.evaluate(() => (window as unknown as { told: boolean[] }).told)).toEqual([true, false, true]);
});
