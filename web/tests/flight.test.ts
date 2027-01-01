// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Life in the air: only the beat of its wings keeps an animal up, and it takes off, goes about and comes down in one piece.
import { describe, expect, test } from 'vitest';
import { chance } from '../src/creatures/exact';
import { flesh } from '../src/creatures/flesh';
import { flight } from '../src/creatures/flight';
import { Flyer, alive } from '../src/creatures/flyer';
import born from '../src/creatures/founders.json';
import { type Creature, livesIn, mutate, written } from '../src/creatures/genes';
import { grow } from '../src/creatures/growth';
import { serve } from '../src/creatures/nursery';
import type { Place } from '../src/creatures/setting';
import { FIRST_ONES } from '../src/creatures/tally';
import { ability } from '../src/creatures/trial';
import type { Animal } from '../src/creatures/animal';

const all = born as unknown as { name: string; creature: Creature }[];
const air = all.filter(({ creature }) => livesIn(creature) === 'air');
const called = (name: string): Creature => structuredClone(all.find((f) => f.name === name)!.creature);

const nothing = (): undefined => undefined;
const SLOPE = 0.08;
const hill = { ground: (x: number) => SLOPE * x, dry: () => true, dressed: nothing, obstacles: [] } as unknown as Place;
const skins = { skin: () => ({ map: null, bumpMap: null }), field: () => () => 0.5, wearing: (x: string) => x } as unknown as ConstructorParameters<typeof Animal>[3];
const met = (k: Creature, seed = 3): Animal => alive(k, flesh(grow(k), 16), ability(k, 6).way, skins, 'x', hill, [], [], [0, 0, 0], 0, seed);
const wide = (points: ArrayLike<number>): number => {
  const xs = Array.from({ length: points.length / 3 }, (_, i) => points[i * 3]!);
  return Math.max(...xs) - Math.min(...xs);
};

test('eight of the first creatures fly, and only these', () => {
  expect(air).toHaveLength(FIRST_ONES.air);
  expect([...new Set(air.map((f) => f.creature.plan))].sort()).toEqual(['backbone', 'bell', 'jointed']);
  expect(met(called('Breeze'))).toBeInstanceOf(Flyer);
  expect(met(called('Wader'))).not.toBeInstanceOf(Flyer);
  expect(written(called('Breeze'))).toMatch(/\(wing [^]*\(twist [^]*\(flies \(beat /);
});

describe.each(air)('$name', ({ creature }) => {
  test('rises by the beat of its wings, and sinks without it', () => {
    const { fault, climb } = flight(creature);
    expect(fault).toBeUndefined();
    expect(climb).toBeGreaterThan(0.2);
    expect(flight(creature, 7, 0).climb).toBeLessThan(-0.3);
  });

  test('takes off and comes down in a minute on a slope, its back up and its joints whole', () => {
    const a = met(creature) as Flyer;
    const seen = new Set<string>();
    let [whole, upright, far] = [1, 1, 0];
    for (let t = 0; t < 60; t += 0.05) {
      a.moment(0.05);
      seen.add(a.pilot.doing);
      whole = Math.min(whole, a.life.folded());
      upright = Math.min(upright, a.life.upward()[1]);
      far = Math.max(far, Math.hypot(a.at.x, a.at.z));
    }
    expect([...seen].sort()).toEqual(['crouches', 'flies', 'lands', 'walks']);
    expect(whole).toBeGreaterThan(0);
    expect(upright).toBeGreaterThan(0); // never on its back
    expect(far).toBeLessThan(50);
  });
});

test('its wings are folded on the ground', () => {
  for (const name of ['Breeze', 'Pennant', 'Dusk', 'Bumble']) {
    const { points, perched } = grow(called(name));
    expect(wide(perched!)).toBeLessThan(wide(points) * 0.8);
  }
});

test('a picture of it is taken in the air', () => {
  const a = met(called('Dusk')) as Flyer;
  a.settle();
  expect(a.pilot.doing).toBe('flies');
});

test('two that want to be in the same place make way for each other', () => {
  const apart = (knows: boolean): number => {
    const there: Animal[] = [];
    const k = called('Parasol');
    for (const x of [0, 1]) there.push(alive(k, flesh(grow(k), 16), [0, -1], skins, 'x', hill, knows ? there : [], [], [x, SLOPE * x, 0], 0, 5));
    for (const a of there) (a as Flyer).hurry();
    for (let t = 0; t < 12; t += 0.05) for (const a of there) a.moment(0.05);
    return there[0]!.at.distanceTo(there[1]!.at);
  };
  expect(apart(true)).toBeGreaterThan(apart(false) * 1.3);
});

test('the young of one that flies live in the air, keep its plan, and can fly', () => {
  const c = chance(5);
  for (const { creature } of air) for (let i = 0; i < 10; i++) expect(livesIn(mutate(creature, c, 27))).toBe('air');
  const parent = called('Biplane');
  const { creature, able } = serve({ kind: 'child', parents: [parent], seed: 12, much: 0.5, skins: 27 });
  expect(creature.plan).toBe(parent.plan);
  expect(able).toBeGreaterThan(0);
  expect(flight(creature).climb).toBeGreaterThan(0.2);
});
