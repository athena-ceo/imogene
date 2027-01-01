// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The way from a first image to an island: what is held out to someone at each point of it, and how it is laid out.
import { describe, expect, test } from 'vitest';
import type { Journey } from '../src/api';
import founders from '../src/creatures/founders.json';
import { type Creature, livesIn } from '../src/creatures/genes';
import { BEST } from '../src/journey/Offers';
import { STAGES, has, next, opens, stageOf } from '../src/journey/stages';
import { spots, stem, strand } from '../src/journey/stem';
import { homecoming, life, read, write } from '../src/place';
import { LANGUAGES } from '../src/words';

const image = { id: 'i', evolution: 'e' } as NonNullable<Journey['image']>;
const creature = { id: 'c' } as NonNullable<Journey['creature']>;
const changed = { line: 3, name: 'Dome', wears: 'Low tide' } as NonNullable<Journey['changed']>;
const LOOPS: Partial<Journey>[] = [{}, { changed }, { home: image, homes: 1 }, { changed, home: image, homes: 2 }];
const EVERY: Journey[] = LOOPS.flatMap((l) => [undefined, image].flatMap((i) => [0, 1, 3].flatMap((kept) => [undefined, creature].flatMap((c) => [false, true].flatMap((shaped) => [false, true].flatMap((alive) => [0, 2].map((portraits) => ({ homes: 0, ...l, ...(i && { image: i }), kept, ...(c && { creature: c }), shaped, alive, portraits }))))))));

test('each step leads to the one after, with the image just made', () => {
  const step = (j: Partial<Journey>) => {
    const { on, say, to } = next({ kept: 0, homes: 0, shaped: false, alive: false, portraits: 0, ...j });
    return [on, say, write(to)];
  };
  expect(step({})).toEqual(['images', 'images', write({ screen: 'start' })]);
  expect(step({ image })).toEqual(['images', 'choose', write({ screen: 'pool', evolution: 'e', generation: null, image: null })]);
  expect(step({ image, kept: 1 })).toEqual(['creatures', 'creatures', write({ screen: 'keep', image: 'i' })]);
  expect(step({ image, kept: 1, creature })).toEqual(['island', 'island', expect.stringMatching(/reshape\?from=i$/)]);
  expect(step({ image, kept: 1, shaped: true })[0]).toBe('creatures'); // the island may well come first
  expect(step({ image, kept: 1, creature, shaped: true })).toEqual(['life', 'life', '/garden/island/life']);
  for (const shaped of [true, false]) // another island would end the life on this one: it is not held out
    expect(step({ image, kept: 1, creature, shaped, alive: true })).toEqual(['images', 'more', write({ screen: 'start' })]);
  // what the island made is told before anything else, also to someone who sent it Imogene's own creatures
  for (const more of [{}, { image, kept: 1 }, { image, kept: 1, creature }])
    expect(step({ ...more, alive: true, changed })).toEqual(['life', 'changed', write(life(null, { family: 3 }))]);
});

test.each(EVERY)('whatever someone has, every way leads to a page there is: %o', (j) => {
  const { on, to } = next(j);
  expect(STAGES).toContain(on);
  for (const p of [to, ...Object.values(opens(j, true)), ...Object.values(opens(j, false))]) {
    const [path, search] = write(p).split('?');
    expect(read(path!, search ?? '')).toEqual(p);
    expect(p.screen).not.toBe('home');
  }
  // a part opens on a screen that belongs to it
  for (const account of [true, false]) for (const [s, p] of Object.entries(opens(j, account))) expect(stageOf(p)).toBe(s);
  expect(Object.keys(has(j))).toEqual(STAGES);
});

test.each([undefined, { mate: null, seed: 7 }, { mate: 'm', seed: 7 }, { mate: null, evolution: 'e', generation: 'g' }, { mate: 'm', evolution: 'e', generation: 'g' }])('the page of a pattern that came home has an address of its own: %o', (young) => {
  const place = homecoming('i', young);
  const [path, search] = write(place).split('?');
  expect(read(path!, search ?? '')).toEqual(place);
  expect(stageOf(place)).toBe('images');
});

test.each(Object.entries(LANGUAGES))('every part and every step has its words in %s', (_, t) => {
  for (const s of STAGES) for (const said of [t.journey.stages[s], t.journey.waiting[s]]) expect(said).toBeTruthy();
  for (const j of EVERY) expect(t.journey.next[next(j).say]).toBeTruthy();
});

describe.each([[1440, 830], [1920, 1010], [1100, 610], [768, 950], [390, 780], [340, 600]])('on a page of %i by %i', (width, height) => {
  test.each([0, 1, 2, 3])('the parts are whole and apart, whichever comes next (%i)', (on) => {
    const { at, tall, narrow } = spots(width, height, on);
    expect(at).toHaveLength(STAGES.length);
    at.forEach((a, k) => {
      expect(a.x - a.size / 2).toBeGreaterThanOrEqual(0);
      expect(a.x + a.size / 2).toBeLessThanOrEqual(width);
      expect(a.y - a.size / 2).toBeGreaterThanOrEqual(0);
      expect(a.y + a.size / 2).toBeLessThanOrEqual(tall);
      if (k !== on) expect(a.size).toBeLessThan(at[on]!.size);
      for (const b of at.slice(k + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.size + b.size) / 2);
    });
    const lows = at.map((a) => a.y + a.size / 2 + 70); // with a title and a line under each
    const [from, ...back] = strand(at, lows, tall, narrow).match(/-?[\d.]+/g)!.map(Number);
    expect(from).toBeLessThanOrEqual(at[3]!.x);
    expect(back.at(-2)!).toBeLessThanOrEqual(at[0]!.x);
    expect(Math.min(from!, ...back)).toBeGreaterThanOrEqual(0);
    expect(stem(at[0]!, at[1]!, narrow)).toMatch(new RegExp(`^M${at[0]!.x} ${at[0]!.y}C.* ${at[1]!.x} ${at[1]!.y}$`));
  });
});

test('each of the first creatures has its turn at wearing an image that is kept', () => {
  expect([...BEST].sort()).toEqual(founders.filter((f) => livesIn(f.creature as unknown as Creature) === 'land').map((f) => f.name).sort());
});
