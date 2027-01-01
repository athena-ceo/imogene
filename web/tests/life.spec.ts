// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Someone's creatures go to live on their island, and all that happens there is found again.
import type { Page } from '@playwright/test';
import type { Living, Look } from '../src/ecosystem/near/living';
import type { View } from '../src/ecosystem/near/view';
import type { Visit } from '../src/ecosystem/near/visit';
import { act, acts, called, expect, keeper, menu, noSideways, part, test, words } from './watched';

declare const living: Pick<Living, 'chronicle' | 'pace' | 'tick' | 'follow' | 'move'> & { view: View; visit: Visit | null };

const who = (page: Page) => page.getByRole('dialog');
const families = (page: Page) => page.getByRole('group', { name: 'Families' }).getByRole('button');
/** Down to one of the first family there still is. */
const meet = async (page: Page): Promise<void> => {
  await families(page).and(page.locator(':enabled')).first().click();
  await words(page, 'Go and see one').click();
};
const open = async (page: Page, path = '/garden/island/life'): Promise<void> => {
  await page.goto(path);
  await expect(page.locator('.sea canvas')).toBeVisible();
};
const lives = async (page: Page, until: number): Promise<void> => {
  await page.evaluate(() => void (living.pace.above = 4000));
  await page.waitForFunction((n) => living.chronicle.now > n, until);
};
/** What the server knows of it. */
const known = async (page: Page) => (await page.request.get('/api/life')).json();
/** What was lived is sent when one leaves, unless all of it was a moment before. */
const leave = async (page: Page): Promise<void> => {
  const last = await page.evaluate(() => Math.floor(living.chronicle.now / 1000) * 1000);
  await part(page, 'Island').click();
  await expect.poll(async () => (await known(page)).last?.tick ?? 0).toBeGreaterThanOrEqual(last);
};

test('far back on the timeline, what was forgotten is lived again and shown', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect(families(page)).toHaveCount(6);
  await lives(page, 5000);
  for (const [tick, seen] of [[2000, 2000], [1230, 1200], [2000, 2000]] as const) {
    await page.evaluate((to) => {
      (living.chronicle as unknown as { sights: Map<number, unknown> }).sights.clear(); // as after a much longer life
      living.pace.above = 0;
      living.move(to, true);
    }, tick);
    await page.waitForFunction((n) => living.chronicle.sight(n), seen, { timeout: 30_000 });
  }
});

test('creatures go ashore from the island, live there, and are found again where they were', async ({ page }) => {
  await keeper(page);
  await page.goto('/garden/island');
  await page.getByRole('link', { name: 'Life on the island' }).click();
  await expect(who(page).getByRole('heading', { name: 'Who will live here?' })).toBeVisible();
  await expect(who(page).locator('.choices button[aria-pressed]').filter({ hasText: 'Slither' })).toHaveAttribute('aria-pressed', 'true');
  await noSideways(page);
  const told = page.waitForResponse('**/api/life/landings');
  await words(who(page), 'Put them ashore').click();
  expect((await told).status()).toBe(204);
  await expect(families(page)).toHaveCount(6);
  await noSideways(page);
  await lives(page, 2500);
  await leave(page);
  const { landings, chapters, last } = await known(page);
  expect(landings).toHaveLength(6);
  expect(last.tick).toBe(chapters.at(-1).tick);
  expect(last.tick).toBeGreaterThanOrEqual(2000);
  await open(page);
  await expect(families(page)).toHaveCount(6);
  expect(await page.evaluate(() => living.chronicle.page(1000)!.census)).toEqual(chapters[0].page.census);
  await page.waitForFunction((n) => living.chronicle.now > n, last.tick);
  expect(await page.evaluate(() => living.tick)).toBeGreaterThanOrEqual(last.tick);
});

test('one more is sent from the menagerie, and joins those who are there', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect(families(page)).toHaveCount(6);
  await lives(page, 1000);
  await leave(page);
  await page.goto('/garden/menagerie?creature=Reverie');
  await act(page, 'Place', 'On the island');
  await expect(who(page).getByRole('heading', { name: 'Who else will come ashore?' })).toBeVisible();
  await expect(who(page).locator('.choices button[aria-pressed=true]')).toHaveText(['Reverie', 'Grazes']);
  await words(who(page), 'Hunts').click();
  await words(who(page), 'Put them ashore').click();
  await expect(families(page)).toHaveCount(7);
  await expect(page).toHaveURL(/island\/life$/);
  await expect.poll(async () => (await known(page)).landings.map((l: { line: number }) => l.line)).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

test('an animal is kept in the menagerie, with where it comes from', async ({ page }) => {
  test.slow();
  await keeper(page);
  await page.request.put('/api/island', { data: { seed: 3 } }); // an island where life lasts: on a few, all of it dies out
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 7000);
  await page.evaluate(() => void (living.pace.above = 1));
  // down among them, until one is of a kind of its own
  const keep = acts(page, 'Keep');
  const fold = page.locator('.fold-it');
  await meet(page);
  await expect(fold).toBeVisible();
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  // on some islands every family stays as it came for a long time: life goes on until one has changed
  const changed = () =>
    page.evaluate(() => {
      const one = [...(living.visit?.seen.values() ?? [])].find(({ animal }) => living.visit!.kinds.get(animal.kind)?.of);
      if (one) living.follow(one.animal.id);
      return !!one;
    });
  for (let until = 9000; !(await changed()); until += 2000) {
    await words(page, 'Back up').click();
    await lives(page, until);
    await page.evaluate(() => void (living.pace.above = 1));
    await meet(page);
    await expect(fold).toBeVisible();
  }
  // it is the one that is shown that is kept, even if another is followed at that very moment
  await expect(keep).toBeVisible();
  await keep.evaluate((button: HTMLButtonElement) => {
    const { seen } = living.visit!;
    const id = living.view.followed!;
    living.view.followed = [...seen.values()].find(({ animal }) => animal.kind !== seen.get(id)!.animal.kind)!.animal.id;
    button.click();
    living.follow(id);
  });
  await expect(menu(page)).toContainText('A copy joins your menagerie.');
  await expect(acts(page, 'Let go')).toBeVisible();
  await act(page, 'Family', 'Its family tree');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(/^Where \p{Lu}\p{Ll}+ [\p{Ll}-]+ comes from$/u);
  const { creatures } = await (await page.request.get('/api/creatures')).json();
  const its = creatures.filter((c: { founder?: string }) => !c.founder);
  expect(its.filter((c: { kept: boolean }) => c.kept)).toHaveLength(1);
  expect(its.every((c: { parents: string[] }) => c.parents.length === 1)).toBe(true);
  // each wears the image its kind had there, which is one of the person's own from now on
  expect(its.every((c: { skin: { image?: string } }) => c.skin.image)).toBe(true);
});

test('one goes to see a family even where it is not known yet where they are', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 600);
  await page.evaluate(() => void (living.pace.above = 0));
  await families(page).and(page.locator(':enabled')).first().click();
  const see = words(page, 'Go and see one');
  await expect(see).toBeVisible();
  await see.evaluate((button: HTMLButtonElement) => {
    (living.chronicle as unknown as { sights: Map<number, unknown> }).sights.clear(); // as when much was lived in a moment
    button.click();
  });
  await expect(menu(page)).toBeVisible();
});

test('the mind of an animal opens beside it, and says what each part of it does', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 600);
  await page.evaluate(() => void (living.pace.above = 1));
  await meet(page);
  const fold = page.locator('.fold-it');
  await expect(fold).toBeVisible();
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  await act(page, 'Inside', 'Its mind');
  const mind = page.getByRole('complementary', { name: 'What goes on in its mind' });
  await expect(mind.getByRole('img', { name: /^A brain/ })).toBeVisible();
  // so early, everyone still thinks as the first of its line did, or nearly: some node there is always
  const node = mind.locator('[data-node]').first();
  await node.click();
  await expect(mind.getByRole('status')).toContainText(/(its|no) urge to/);
  await expect(mind.getByRole('status')).toContainText('right now');
  await expect(mind.locator('.formula .told').first()).toBeVisible();
  await noSideways(page);
  // the bar is as long as what it feels is strong, which changes as it lives
  const long = (): Promise<string[]> => mind.locator('[data-part]').evaluateAll((all) => all.map((e) => (e as HTMLElement).style.width));
  expect((await long()).every((w) => /^[\d.]+%$/.test(w))).toBe(true);
  // the way out stays in view, however far down one has read, and the animal is not behind what is said of it
  await mind.evaluate((m) => m.scrollTo(0, m.scrollHeight));
  await expect(words(mind, 'Close')).toBeInViewport({ ratio: 1 });
  const wide = page.viewportSize()!.width;
  if (wide > 860) {
    const middle = (): Promise<number> => page.evaluate(() => (innerWidth - living.view.covered.right) / 2);
    const [its, panel] = [(await menu(page).boundingBox())!, (await mind.boundingBox())!];
    expect(its.x + its.width).toBeLessThanOrEqual(panel.x);
    await expect.poll(async () => Math.abs((await middle()) - panel.x / 2)).toBeLessThan(3);
  } else {
    // on a phone the animal stands above it, in the middle of what is left of the screen
    const middle = (): Promise<number> => page.evaluate(() => (innerHeight - living.view.covered.bottom) / 2);
    const [said, panel] = [(await page.locator('.when').boundingBox())!, (await mind.boundingBox())!];
    expect(panel.y).toBeGreaterThanOrEqual(page.viewportSize()!.height * 0.4);
    await expect.poll(async () => Math.abs((await middle()) - (said.y + said.height + panel.y) / 2)).toBeLessThan(3);
  }
  // one closes it first, and is still down there
  await page.mouse.move(2, 2);
  await page.locator('.sea').evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press('Escape');
  await expect(mind).toHaveCount(0);
  await expect(acts(page, 'Inside')).toBeVisible();
});

test('of an animal that is wounded, one reads that it is, until it has healed', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 600);
  await page.evaluate(() => void (living.pace.above = 1));
  await meet(page);
  const fold = page.locator('.fold-it');
  await expect(fold).toBeVisible();
  await words(page, 'Pause').click(); // it neither heals nor dies meanwhile
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  const wound = (hurt: number): Promise<void> => page.evaluate((h) => void (living.visit!.seen.get(living.view.followed!)!.animal.hurt = h), hurt);
  const said = menu(page).getByText(/ounded: it is slower until it heals$/);
  await wound(0);
  await expect(said).toHaveCount(0);
  await wound(0.8);
  await expect(said).toHaveText('Badly wounded: it is slower until it heals');
  await noSideways(page);
  await wound(0.3);
  await expect(said).toHaveText('Wounded: it is slower until it heals');
  await wound(0);
  await expect(said).toHaveCount(0);
});

test('the names around a brain stand apart and inside, however wide it is', async ({ page }) => {
  await page.goto('/guide');
  const wrong = await page.evaluate(async () => {
    const from = (name: string) => import(/* @vite-ignore */ `/src/${name}.ts`);
    const { brain } = (await from('brain')) as typeof import('../src/brain');
    const { LANGUAGES } = (await from('words')) as typeof import('../src/words');
    const { BORN_WITH } = (await from('ecosystem/mind')) as typeof import('../src/ecosystem/mind');
    await document.fonts.ready;
    const g = document.createElement('canvas').getContext('2d')!;
    const all: string[] = [];
    for (const [language, { life }] of Object.entries(LANGUAGES))
      for (let width = 330; width <= 840; width += 10) {
        const its = brain(BORN_WITH, [], width, life.mind);
        const names = its.organs.map((o) => {
          const urge = o.is === 'urge';
          const size = urge ? (its.small ? 19 : 25) : its.small ? 15 : 18;
          g.font = `${size}px ${urge ? 'Federo,serif' : '"Alegreya Sans",sans-serif'}`;
          const long = g.measureText((urge ? life.mind.urges : life.mind.senses)[o.name]!).width;
          const x = o.tag.x - { left: 0, center: long / 2, right: long }[o.tag.side as 'left' | 'center' | 'right'];
          return { name: o.name, x, y: o.tag.y - size / 2, right: x + long, bottom: o.tag.y + size / 2 };
        });
        for (const a of names) {
          if (a.x < 0 || a.right > width) all.push(`${language} ${width}: ${a.name} is cut off`);
          for (const b of names) if (a.name < b.name && a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom) all.push(`${language} ${width}: ${a.name} and ${b.name}`);
        }
      }
    return all;
  });
  expect(wrong).toEqual([]);
});

test('hunters who are on their way are announced, and their family is not taken for one that died out', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  // the hunters land at step 2,500: however slow the computer is, time nearly stands still until all is read
  await page.evaluate(() => void (living.pace.above = 500));
  await page.waitForFunction(() => living.chronicle.now > 300 && (living.pace.above = 1));
  const status = page.locator('.when');
  await expect(status).toHaveText(/^Generation \d+ · \d+ grazers\. The hunters come ashore a little later\.$/);
  const awaited = page.getByRole('button', { name: /has not come ashore yet$/ });
  await expect(awaited).toHaveCount(1);
  await expect(awaited).toBeDisabled();
  await expect(words(page, 'Bring hunters ashore')).toHaveCount(0);
  // now and then a grazer's young hunts before they land: a hunt is offered if there was one, and only then
  const hunted = (): Promise<number> => page.evaluate(() => Number(living.chronicle.scenes.some((s) => s.what === 'hunt')));
  await expect.poll(async () => (await words(page, 'See a hunt').count()) === (await hunted())).toBe(true);
  await noSideways(page);
  await lives(page, 2600);
  await expect(awaited).toHaveCount(0);
  await expect(status).toHaveText(/, \d+ hunters? · \d+ living reefs?(, \d+ ruins?)?$/);
  await expect(words(page, 'Bring hunters ashore')).toHaveCount(0);
});

test('one visits a reef and a ruin, and reads how each has lived', async ({ page }) => {
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 2600); // the first reefs have come, and live on what they brought
  const fold = page.locator('.fold-it');
  const footer = page.locator('footer');
  const card = menu(page);
  const pressed = footer.locator('.acts button[aria-pressed=true]');
  /** The others that stand there, as the test needs them: chance decides nothing. */
  const others = (state: 'living' | 'ruins'): Promise<void> =>
    page.evaluate((s) => {
      for (const r of living.view.reefs) if (r.id !== living.view.reef) Object.assign(r, { died: s === 'ruins' ? 1 : 0 });
    }, state);
  const unfold = async (): Promise<void> => {
    await expect(fold).toBeVisible();
    if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  };
  await words(footer, 'See a reef').click();
  await expect(fold).toBeVisible();
  await words(footer, 'Pause').click();
  await expect(pressed).toHaveText('See a reef'); // only what one looks at is highlighted
  await others('living');
  await unfold();
  await called(page, 'A living reef');
  await act(page, 'Inside');
  await expect(card).toContainText(/Its mesh lets in .+ grazers?/);
  await expect(card).toContainText('It has lived on the dead for');
  await noSideways(page);
  const seen = await page.evaluate(() => living.view.reef);
  await act(page, 'Family', 'Another reef');
  await expect.poll(() => page.evaluate(() => living.view.reef)).not.toBe(seen);
  // the last one that lives leads to no other, but to what is left of them
  await others('ruins');
  await act(page, 'Family', 'Another reef');
  await called(page, 'A ruin');
  await expect(card).toContainText(/\d+% of its skeleton still stands/);
  await noSideways(page);
  await fold.click(); // on a phone the card covers the buttons until it is folded
  await expect(pressed).toHaveText('See a ruin');
  await words(page, 'Back up').click();
  await expect(card).toHaveCount(0);
  await expect(pressed).toHaveCount(0);
});

test('where nobody hunts, hunters are brought ashore, from the air or from among the animals', async ({ page }) => {
  await keeper(page);
  await open(page);
  await expect(who(page)).toBeVisible(); // the buttons are looked for once, and come with it
  for (const grazes of await words(who(page), 'Grazes').all()) await grazes.click();
  await words(who(page), 'Put them ashore').click();
  await lives(page, 300);
  // so early that all are as they came: later, one may be born that hunts
  await page.evaluate(() => ((living.pace.above = 1), living.move(20, true)));
  // what is lived ahead may hold the hunt of one born later: here it holds none
  await page.evaluate(() => {
    const { scenes } = living.chronicle;
    scenes.splice(0);
    scenes.push = () => 0;
  });
  const bring = words(page, 'Bring hunters ashore');
  await expect(page.locator('.when')).toHaveText(/ grazers, 0 hunters( · |$)/);
  await expect(words(page, 'See a hunt')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /has not come ashore yet$/ })).toHaveCount(0);
  const chosen = async (): Promise<void> => {
    await expect(who(page).getByRole('heading', { name: 'Who else will come ashore?' })).toBeVisible();
    await expect(who(page).locator('.choices .in')).toHaveCount(1);
    await expect(words(who(page), 'Hunts')).toHaveAttribute('aria-pressed', 'true');
  };
  await bring.click();
  await chosen();
  await words(who(page), 'Not now').click();
  // where nobody is left at all, hunters would starve: they are not what is offered first
  const were = await page.evaluate(() => {
    const { count } = living.chronicle.page(living.tick)!.census;
    const all = { ...count };
    Object.assign(count, { grazers: 0, both: 0 });
    return all;
  });
  await expect(page.locator('.when')).toHaveText('Nobody lives here any more');
  await expect(bring).toHaveCount(0);
  await page.evaluate((all) => void Object.assign(living.chronicle.page(living.tick)!.census.count, all), were);
  await expect(bring).toBeVisible();
  await meet(page);
  await expect(words(page, 'Back up')).toBeVisible();
  await expect(words(page, 'Put others ashore')).toBeVisible();
  await noSideways(page);
  await bring.click();
  await chosen();
  await words(who(page), 'Put them ashore').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(7);
  expect((await known(page)).landings.at(-1).genes[0]).toBeGreaterThan(0.65);
  await lives(page, await page.evaluate(() => living.chronicle.now + 100));
  await expect(page.locator('.when')).toHaveText(/, [1-9]\d* hunters?( · |$)/);
  await expect(bring).toHaveCount(0);
});

test('on a phone, however small, nothing lies over what is said of a family or of an animal', async ({ page }) => {
  await keeper(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await lives(page, 600);
  await page.evaluate(() => void (living.pace.above = 1));
  /** Nothing lies over what is said; on a phone of the usual size there is `room` left above it, to see the animals. */
  const apart = async (room = 0): Promise<void> => {
    for (const [width, height] of [[390, 844], [375, 667], [360, 640]] as const) {
      await page.setViewportSize({ width, height });
      const [card, foot] = [(await page.locator('.one, .menu').boundingBox())!, await page.locator('footer .acts, footer .time').evaluateAll((all) => Math.min(...all.map((e) => e.getBoundingClientRect()).filter((r) => r.height).map((r) => r.y)))];
      expect(card.y + card.height, `${width} by ${height}`).toBeLessThanOrEqual(foot);
      if (height > 800 && room) expect(card.y - (await page.locator('.when').evaluate((e) => e.getBoundingClientRect().bottom))).toBeGreaterThan(room);
    }
  };
  await families(page).and(page.locator(':enabled')).first().click();
  await expect(words(page, 'Go and see one')).toBeVisible();
  await apart();
  await words(page, 'Go and see one').click();
  const fold = page.locator('.fold-it');
  await expect(fold).toBeVisible();
  if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  await apart();
  // wounded, in the middle of a chase, with a parent and a young one: as much as can be said of an animal
  await page.evaluate(() => {
    const { heard } = living as unknown as { heard: { onLook(look: Look): void } };
    const on = heard.onLook;
    heard.onLook = (look) => on(look.one ? { ...look, one: { ...look.one, doing: 'hunt', other: 'prey', young: true, parent: true, hurt: 0.9 } } : look);
  });
  await expect(words(page, 'Its prey')).toBeVisible();
  await apart(100);
  // folded away, it leaves room for what can be done
  await fold.click();
  await expect(words(page, 'Back up')).toBeVisible();
  await apart();
});

test('another island ends the life on this one, which is said before', async ({ page }) => {
  await keeper(page);
  const warning = page.getByText('The life on your island will end with it.');
  await page.goto('/garden/island/reshape?seed=7');
  await expect(words(page, 'Make it my island')).toBeVisible();
  await expect(warning).toHaveCount(0);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(6);
  await page.goto('/garden/island/reshape?seed=7');
  await expect(warning).toBeVisible();
  await noSideways(page);
  await words(page, 'Make it my island').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(0);
});

test('when life went on differently on another screen, this one shows it as it stands', async ({ page, context, refusals }) => {
  refusals.push('409');
  await keeper(page);
  await open(page);
  await words(who(page), 'Put them ashore').click();
  await expect.poll(async () => (await known(page)).landings.length).toBe(6);
  const { landings } = await known(page);
  await context.request.post('/api/life/landings', { data: { known: 6, landings: [{ ...landings[0], line: 1, at: 900 }] } });
  await words(page, 'Put others ashore').click();
  await who(page).locator('.choices button[aria-pressed]').filter({ hasText: 'Reverie' }).click();
  await words(who(page), 'Put them ashore').click();
  await expect.poll(() => page.evaluate(() => typeof living !== 'undefined' && living.chronicle.now)).toBeLessThan(900);
  await expect(families(page)).toHaveCount(6);
  expect((await known(page)).landings).toHaveLength(7);
});
