// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Body plans: what the first creatures' are, and that births and crossings keep them.
import { describe, expect, test } from 'vitest';
import { chance } from '../src/creatures/exact';
import born from '../src/creatures/founders.json';
import { livesIn, count, type Creature, type Genes, genesOf, make, mate, mutate, planned, written } from '../src/creatures/genes';
import { grow } from '../src/creatures/growth';
import { LIMBS, parted, PLANS, type Plan, reused, segmented } from '../src/creatures/plan';
import type { Limb, Part } from '../src/creatures/genes';

const founders = born as unknown as { name: string; creature: Creature }[];
const called = (name: string): Creature => structuredClone(founders.find((f) => f.name === name)!.creature);
const kinds = (p: Part): string[] => p.limbs.flatMap((l) => [l.kind!, ...kinds(l.part)]);
const bare = (genes: unknown): Genes => JSON.parse(JSON.stringify(genes, (k, v: unknown) => (k === 'kind' || k === 'plan' ? undefined : v))) as Genes;
const CARRY = ['leg', 'fin', 'wing', 'arm'];
const pairs = (k: Creature): number => k.trunk.limbs.reduce((n, l) => n + (l.around === 2 && CARRY.includes(l.kind!) ? l.rows : 0), 0);

describe('the first creatures', () => {
  const THEIRS: Record<Plan, string[]> = {
    backbone: ['Sail', 'Wader', 'Antler', 'Longneck', 'Stalker', 'Dome', 'Hopper', 'Basker', 'Tusker', 'Strutter', 'Prowler', 'Slither', 'Glint', 'Lance', 'Veil', 'Paddler', 'Breeze', 'Pennant', 'Dusk', 'Biplane'],
    jointed: ['Reverie', 'Quintet', 'Halberd', 'Hundred', 'Strider', 'Pip', 'Sidestep', 'Needle', 'Flutter', 'Bumble'], tentacled: ['Carrier', 'Jet', 'Octave', 'Nautilus'], bell: ['Bell', 'Lantern', 'Parasol'], star: ['Plume', 'Asterisk'], worm: ['Ribbon'],
  };
  test('each has its plan', () => {
    for (const plan of PLANS) expect(founders.filter((f) => f.creature.plan === plan).map((f) => f.name)).toEqual(THEIRS[plan]);
  });
  test('each limb has its name', () => {
    expect(kinds(called('Tusker').trunk)).toEqual(['neck', 'head', 'eye', 'feeler', 'spine', 'feeler', 'leg', 'leg', 'tail']);
    expect(kinds(called('Reverie').trunk)).toEqual(['leg', 'spine', 'eye']);
    expect(kinds(called('Strutter').trunk)).toEqual(['neck', 'head', 'eye', 'leg', 'wing', 'tail']);
    expect(kinds(called('Stalker').trunk)).toContain('arm');
  });
  test.each(founders.filter((f) => livesIn(f.creature) === 'land'))('$name grows as it did before it had a plan, which is found from its shape alone', ({ creature }) => {
    const old = bare(genesOf(creature));
    expect(planned(old)).toEqual(genesOf(creature));
    expect([...grow({ ...old, skin: 0 }).points]).toEqual([...grow(creature).points]);
  });
  test('it is written with its genes', () => {
    expect(written(called('Prowler'))).toContain('(plan backbone)');
    expect(written(called('Hundred'))).toContain('(leg pairs 7');
  });
});

describe('from parent to child', () => {
  test.each(founders)('$name’s line keeps its plan, and its limbs stay what they are', ({ creature }) => {
    const c = chance(12);
    let k = creature;
    for (let i = 0; i < 60; i++) {
      k = mutate(k, c, 20, 0.7);
      expect(k.plan).toBe(creature.plan);
      expect(count(k.trunk)).toBeLessThanOrEqual(30);
      if (k.plan === 'backbone') expect(pairs(k)).toBe(pairs(creature));
      for (const kind of kinds(k.trunk)) expect(LIMBS).toContain(kind);
      expect(kinds(k.trunk).filter((x) => x === 'eye')).toEqual(kinds(creature.trunk).filter((x) => x === 'eye'));
      for (const l of k.trunk.limbs) if (l.kind === 'leg') expect(l.part.length >= 0.4 && l.out <= 0.6 && !l.part.hard).toBe(true);
    }
  });
  test('at most births the limbs are the same', () => {
    const c = chance(5);
    const young = founders.flatMap(({ creature }) => Array.from({ length: 40 }, () => [kinds(creature.trunk).join(), kinds(mutate(creature, c, 20, 0.4).trunk).join()]));
    const same = young.filter(([a, b]) => a === b).length / young.length;
    expect(same).toBeGreaterThan(0.88);
    expect(same).toBeLessThan(0.99);
  });
  test('a segment more goes with what sits on it', () => {
    const c = chance(2);
    const seen = new Set<number>();
    for (let i = 0; i < 20; i++) {
      const { trunk } = called('Reverie');
      const long = trunk.length;
      segmented(trunk, 'jointed', c);
      const [legs, spines] = trunk.limbs as [Limb, Limb];
      expect(spines.rows).toBe(legs.rows);
      expect(trunk.length / long).toBeCloseTo(legs.rows / 6);
      seen.add(legs.rows);
    }
    expect(seen).toEqual(new Set([5, 7]));
  });
  test('front legs may become something else, and hind legs stay', () => {
    const c = chance(9);
    const became = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const k = called('Prowler');
      reused(k.trunk, c);
      const after = make.settle(k);
      const [front, hind] = after.trunk.limbs.filter((l) => CARRY.includes(l.kind!)).sort((a, b) => a.from - b.from) as [Limb, Limb];
      became.add(front.kind!);
      expect(hind.kind).toBe('leg');
      expect(after.plan).toBe('backbone');
    }
    expect(became).toEqual(new Set(['arm', 'fin', 'wing']));
  });
  test('two pairs written as one row are the same body once they are parted', () => {
    const [k, own] = [called('Dome'), called('Dome')];
    parted(own.trunk);
    expect(own.trunk.limbs.filter((l) => l.kind === 'leg')).toHaveLength(2);
    const [a, b] = [grow(k), grow(own)];
    a.points.forEach((v, i) => expect(b.points[i]).toBeCloseTo(v, 6));
    a.springs.beat.forEach((v, i) => expect(b.springs.beat[i]).toBeCloseTo(v, 6));
  });
});

describe('of two parents', () => {
  test('with one plan, a child has each region from one of them', () => {
    const [a, b] = [called('Antler'), called('Longneck')];
    const c = chance(4);
    const necks = [a, b].map((k) => k.trunk.limbs.find((l) => l.kind === 'neck')!.part.length);
    const tails = [a, b].map((k) => k.trunk.limbs.find((l) => l.kind === 'tail')!.part.length);
    const met = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { trunk, plan } = mate(a, b, c);
      expect(plan).toBe('backbone');
      expect(trunk.limbs.map((l) => l.kind).sort()).toEqual(['leg', 'leg', 'neck', 'tail']);
      const of = (all: number[], kind: string): number => all.indexOf(trunk.limbs.find((l) => l.kind === kind)!.part.length);
      met.add(`${of(necks, 'neck')} ${of(tails, 'tail')}`);
    }
    expect(met).toEqual(new Set(['0 0', '0 1', '1 0', '1 1']));
  });
  test('with two plans, it has all of one, in the colours and the tempo of the other', () => {
    const [a, b] = [called('Prowler'), called('Hundred')];
    const child = mate(a, b, chance(4));
    expect([child.plan, child.trunk]).toEqual([a.plan, a.trunk]);
    expect([child.skin, child.grain, child.pace]).toEqual([b.skin, b.grain, b.pace]);
  });
  test('one that stands on two legs and one on four give their young all the legs of one', () => {
    const c = chance(6);
    for (let i = 0; i < 40; i++) {
      const legs = mate(called('Stalker'), called('Prowler'), c).trunk.limbs.filter((l) => CARRY.includes(l.kind!)).map((l) => l.kind).sort();
      expect([['arm', 'leg'], ['leg', 'leg']]).toContainEqual(legs);
    }
  });
});

test('a body with far too many limbs is brought down to what one can carry', () => {
  const limb = (from: number): Limb => make.limb({ from, to: from }, make.part({}));
  const { plan: _, ...k } = called('Pip');
  k.trunk.limbs = Array.from({ length: 40 }, (_, i) => limb(i / 40));
  expect(count(make.settle(k).trunk)).toBeLessThanOrEqual(30);
});
