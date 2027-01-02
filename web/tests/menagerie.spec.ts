// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The menagerie in someone's garden: creatures are dressed, bred and kept, and are still there on return.
import type { Page } from '@playwright/test';
import founders from '../src/creatures/founders.json' with { type: 'json' };
import { act, acts, back, called, expect, keeper, menu, noSideways, part, test, words } from './watched';

const FIRST = 19; // creatures that everyone begins with

/** All that live in a place, by their portraits. */
const pool = (page: Page, title = 'Creatures') => page.getByRole('region', { name: title, exact: true });
const creatures = (page: Page) => pool(page).locator('.cell .look');
/** One of them, or its bud. Those that are leaving the screen can't be touched. */
const one = (page: Page, name: string) => page.locator('.pool > :not([inert])').getByRole('button', { name, exact: true });
const names = (page: Page): Promise<string[]> => creatures(page).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!));
const open = async (page: Page, path = '/garden/menagerie'): Promise<void> => {
  await page.goto(path);
  await expect(page.locator('.pool .cell').first()).toBeVisible();
};
const choose = async (page: Page, name: string): Promise<void> => {
  await one(page, name).click();
  await called(page, name);
};
const place = (page: Page, name: string) => page.getByRole('group', { name: 'Where they live' }).getByRole('button', { name });
/** What is bred of what stays in one place. */
const line = async (page: Page, kind: string): Promise<unknown[]> => ((await (await page.request.get('/api/rooted')).json()) as Record<string, unknown[]>)[kind] ?? [];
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
  await page.goto('/garden/island?place=moss');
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
  const born = await names(page);
  expect(new Set(born).size).toBe(6);
  for (const name of born) expect(name).toMatch(/^\p{Lu}\p{Ll}+ [\p{Ll}-]+$/u); // two words, and no number
  const third = born[2]!;
  await choose(page, third);
  const genes = await genesOf(page);
  await page.reload();
  expect(await genesOf(page)).toBe(genes);
  expect((await names(page)).filter((_, i) => i !== 2)).toEqual(born.filter((_, i) => i !== 2)); // the one in the middle says what a touch on it does
  await act(page, 'Keep');
  await expect(acts(page, 'Let go')).toBeVisible();
  await back(page, 'Back to the new creatures').click();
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
    for (const name of await names(page)) {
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
  await page.getByRole('button', { name: 'Bring it back' }).click();
  await called(page, 'Sail');
  await act(page, 'Let go');
  await expect(acts(page, 'Keep')).toBeVisible();
  await words(menu(page), 'Close').click();
  await expect(creatures(page)).toHaveCount(FIRST - 1);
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
  const all = '2 of 3 are walking. Statue never found its feet. Touch one to look at it, and to keep it.';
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

for (const [where, many, first, other, moves] of [['In the sea', 13, 'Octave', 'Nautilus', 'See it swim'], ['In the air', 8, 'Bumble', 'Needle', 'See it fly']] as const)
  test(`those that live ${where.toLowerCase()} have their own place, where they are bred, and stay out of the island`, async ({ page }) => {
    await keeper(page);
    await open(page);
    await expect(place(page, 'On land')).toHaveAttribute('aria-pressed', 'true');
    await expect(place(page, where)).toHaveText(`${where}${many}`);
    await place(page, where).click();
    await expect(creatures(page)).toHaveCount(many);
    await noSideways(page);
    await choose(page, first);
    await expect(acts(page, moves)).toBeVisible();
    await act(page, 'Place', 'On the island');
    await expect(menu(page).getByText(`It lives in the ${where.slice(7)}.`)).toBeVisible();
    await act(page, 'Breed', 'Cross with another…');
    await expect(menu(page).getByRole('button', { name: other })).toBeVisible();
    await expect(menu(page).getByRole('button', { name: 'Hundred' })).toHaveCount(0);
    // its address leads to where it lives
    await page.reload();
    await called(page, first);
    await expect(one(page, other)).toBeVisible();
    await act(page, 'Breed', 'See its young');
    await expect(page.getByRole('heading', { name: `Young of ${first}` })).toBeVisible();
    await expect(creatures(page)).toHaveCount(6, { timeout: 60_000 });
  });

test('what stays on the seabed is bred one at a time, and can go back', async ({ page }) => {
  await keeper(page);
  await open(page);
  await place(page, 'On the seabed').click();
  const seabed = pool(page, 'What grows on the seabed').locator('.cell');
  await expect(seabed).toHaveCount(14);
  await expect(page.getByText('on the one you want to breed.')).toBeVisible();
  await choose(page, 'Kelp');
  await expect(menu(page)).toContainText('Seaweed, the first of its line');
  await act(page, 'Family', 'The one before it');
  await expect(menu(page).getByRole('status')).toHaveText('It is the first of its line.');
  await act(page, 'Inside');
  await expect(menu(page)).toContainText('Every leaf hangs from a float');
  await noSideways(page);
  await act(page, 'Breed');
  // the one that is bred from is kept in its parent's place, and so is the one that is kept
  await expect(page.getByRole('heading', { name: 'Young of Kelp' })).toBeVisible();
  await expect(seabed).toHaveCount(6);
  await bud(page, 'Young 2').click();
  await bud(page, 'Young 3').click();
  await expect(bud(page, 'Young 2')).toHaveAttribute('aria-pressed', 'false');
  await words(page, 'Breed this one').click();
  await expect.poll(async () => (await line(page, 'kelp')).length).toBe(1);
  await expect(page.locator('.cell.chosen')).toHaveCount(0);
  await choose(page, 'Young 5');
  await noSideways(page);
  await expect(menu(page)).toContainText('Seaweed, 2 births from the first');
  await act(page, 'Family', 'Back to the first');
  await expect(menu(page).getByRole('status')).toHaveText('Nobody has kept it yet. Keep it, and its line can go back.');
  await act(page, 'Keep');
  await called(page, 'Kelp');
  await expect(seabed).toHaveCount(14);
  await expect(menu(page)).toContainText('Seaweed, 2 births from the first');
  const two = await line(page, 'kelp');
  expect(two).toHaveLength(2);
  // it is still there another day, goes back to the first, and comes forward again
  await page.reload();
  await expect(menu(page)).toContainText('2 births from the first');
  await act(page, 'Family', 'Back to the first');
  await expect(menu(page)).toContainText('Seaweed, the first of its line');
  expect(await line(page, 'kelp')).toEqual([]);
  await words(menu(page), 'Bring it back').click();
  await expect(menu(page)).toContainText('2 births from the first');
  await act(page, 'Family', 'The one before it');
  await expect(menu(page)).toContainText('1 birth from the first');
  expect(await line(page, 'kelp')).toEqual(two.slice(0, 1));
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await expect(seabed).toHaveCount(14);
});

test('any two plants of the meadow can be crossed, and the young one keeps both in its name', async ({ page }) => {
  await keeper(page);
  await open(page);
  await place(page, 'In the meadow').click();
  const meadow = pool(page, 'What grows in the meadow').locator('.cell');
  await expect(meadow).toHaveCount(16);
  await noSideways(page);
  await choose(page, 'Palm');
  await expect(menu(page)).toContainText('Tree, the first of its line');
  await act(page, 'Breed', 'Cross with another…');
  await expect(menu(page).getByRole('group', { name: 'Cross with another…' }).getByRole('button')).toHaveCount(15);
  await noSideways(page);
  // the other one is touched where it stands, or by its name
  await one(page, 'Candle cactus').click();
  await expect(page.getByRole('heading', { name: 'Young of Palm and Candle cactus' })).toBeVisible();
  await expect(page).toHaveURL(/mate=candle/);
  await choose(page, 'Young 2');
  await act(page, 'See it sway');
  // it is kept, and seen in its garden
  await expect(page).toHaveURL(/rooted=palm&walk=/);
  await called(page, 'Palm × candle cactus');
  const [birth] = await line(page, 'palm');
  expect(birth).toMatchObject({ mate: { kind: 'candle' } });
  expect(await line(page, 'candle')).toEqual([]);
  if (process.env.IMAGES === 'off') await expect.poll(() => page.evaluate(() => document.documentElement.dataset.bed)).toContain('palm candle.');
  await words(page, 'See them all').click();
  // two of the same litter are crossed: the first is kept, and the other is its mate
  await act(page, 'Breed', 'See its young');
  await expect(meadow).toHaveCount(6);
  const second = await page.evaluate(() => new URL(location.href).searchParams.get('litter')!);
  await bud(page, 'Young 1').click();
  await bud(page, 'Young 4').click();
  await words(page, 'Breed these 2').click();
  await expect.poll(async () => (await line(page, 'palm')).length).toBe(2);
  await expect(page).toHaveURL(new RegExp(`mate=${Number(second) + 3}`));
  await choose(page, 'Young 1');
  await page.reload();
  await called(page, 'Young 1');
  await act(page, 'Keep');
  await called(page, 'Palm × candle cactus');
  expect((await line(page, 'palm'))[2]).toMatchObject({ mate: { kind: 'palm' } });
  await expect(menu(page)).toContainText('3 births from the first');
  await act(page, 'Inside');
  await expect(menu(page)).toContainText('crossed with: Candle cactus');
  await act(page, 'Family', 'Back to the first');
  await called(page, 'Palm');
  await words(menu(page), 'Bring it back').click();
  await expect.poll(async () => (await line(page, 'palm'))[0]).toEqual(birth);
  // it grows on the island too, and nothing that was not bred does
  await page.goto('/garden/island');
  if (process.env.IMAGES === 'off') await expect(page.locator('.sea canvas')).toHaveAttribute('data-planted', /^palm candle\.\S+ \S+ palm\.\S+$/);
  // a creature that is called for is met among the creatures
  await open(page, '/garden/menagerie?creature=Pip');
  await called(page, 'Pip');
});

/** The bud of one: one chooses by it, whatever it is. */
const bud = (page: Page, name: string) => one(page, `Choose ${name} to breed`);

test('several are chosen by their buds and bred together, without opening any of them', async ({ page }) => {
  await keeper(page);
  await open(page);
  // how to begin is said before anything is touched, and the button is there
  await expect(page.locator('.how-to')).toContainText('on each one you want to breed.');
  await expect(words(page, 'Breed')).toBeDisabled();
  await expect(words(page, 'Breed')).toBeInViewport({ ratio: 1 });
  const parents = page.getByRole('group', { name: 'Chosen to breed' }).getByRole('button');
  for (const [i, name] of ['Pip', 'Reverie', 'Strider'].entries()) {
    await bud(page, name).click();
    await expect(parents).toHaveCount(i + 1);
    await expect(words(page, i ? `Breed these ${i + 1}` : 'Breed this one')).toBeEnabled();
  }
  await expect(menu(page)).toHaveCount(0);
  await noSideways(page);
  // one is left out by its face. They stay chosen while one is looked at, which is chosen by a touch in the middle
  await words(page, 'Leave out Reverie').click();
  await choose(page, 'Reverie');
  await expect(bud(page, 'Pip')).toHaveAttribute('aria-pressed', 'true');
  await expect(words(page, 'Breed these 2')).toBeVisible();
  await page.locator('.cell.heart .look').click();
  await words(page, 'Breed these 3').click();
  await expect(page.getByRole('heading', { name: 'Young of Pip, Strider and Reverie' })).toBeVisible();
  await expect(creatures(page)).toHaveCount(6, { timeout: 60_000 });
  await expect(page.locator('.cell.chosen')).toHaveCount(0);
  await page.getByRole('link', { name: 'All of them' }).click();
  await expect(bud(page, 'Strider')).toHaveAttribute('aria-pressed', 'true');
  await words(page, 'Breed these 3').click();
  // young ones that nobody kept are bred the same way, and each has two parents
  await expect(creatures(page)).toHaveCount(6, { timeout: 60_000 });
  const born = await names(page);
  await bud(page, born[0]!).click();
  await bud(page, born[4]!).click();
  await words(page, 'Breed these 2').click();
  const kept = async (): Promise<number[]> => {
    const { creatures: all } = (await (await page.request.get('/api/creatures')).json()) as { creatures: { founder: string | null; parents: string[] }[] };
    return all.filter((c) => !c.founder).map((c) => c.parents.length);
  };
  await expect.poll(kept).toEqual([2, 2]);
});

test('they are seen alive one touch away, and followed there', async ({ page }) => {
  await keeper(page);
  await open(page);
  await expect(page.locator('.sea')).toHaveCount(0); // nothing is drawn there before
  await page.getByRole('link', { name: 'See them walk' }).click();
  await expect(page.locator('.sea canvas')).toBeVisible();
  const there = page.getByRole('group', { name: 'Creatures' }).getByRole('button');
  await expect(there).toHaveCount(FIRST);
  await noSideways(page);
  await there.getByText('Strider', { exact: true }).click();
  await called(page, 'Strider');
  if (process.env.IMAGES === 'off') await expect(page.locator('.sea canvas')).toHaveAttribute('data-followed', 'Strider');
  await expect(acts(page, 'See it walk').locator('xpath=ancestor-or-self::button')).toHaveAttribute('aria-pressed', 'true');
  await noSideways(page);
  // back among the others, it is the one that is looked at
  await words(page, 'See them all').click();
  await expect(page.locator('.sea')).toHaveCount(0);
  await called(page, 'Strider');
  await expect(creatures(page)).toHaveCount(FIRST);
  await words(menu(page), 'Close').click();
  await place(page, 'On the seabed').click();
  await page.getByRole('link', { name: 'See them sway' }).click();
  await expect(page.getByRole('group', { name: 'What grows on the seabed' }).getByRole('button')).toHaveCount(14);
  await words(page, 'Kelp').click();
  await called(page, 'Kelp');
  await page.keyboard.press('Escape');
  await expect(menu(page)).toHaveCount(0);
  await expect(page.locator('.sea canvas')).toBeVisible();
});

test('plants are chosen by their buds too, up to four', async ({ page }) => {
  await keeper(page);
  await open(page);
  await place(page, 'In the meadow').click();
  for (const name of ['Palm', 'Candle cactus', 'Great fern', 'Spire']) await bud(page, name).click();
  await expect(bud(page, 'Shade tree')).toBeDisabled();
  await expect(bud(page, 'Spire')).toBeEnabled();
  await bud(page, 'Spire').click();
  await noSideways(page);
  await words(page, 'Breed these 3').click();
  await expect(page.getByRole('heading', { name: 'Young of Palm, Candle cactus and Great fern' })).toBeVisible();
  await expect(page).toHaveURL(/mate=candle%2Cfern/);
  await choose(page, 'Young 2');
  await act(page, 'Keep');
  await expect.poll(async () => (await line(page, 'palm'))[0]).toMatchObject({ mate: { kind: 'fern' } });
  await called(page, 'Palm × great fern');
});
