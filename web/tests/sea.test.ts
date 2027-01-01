// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Life in the sea: whoever swims stays upright and whole for as long as one looks, and squids go by jet with their arms together.
import { describe, expect, test } from 'vitest';
import born from '../src/creatures/founders.json';
import { flesh } from '../src/creatures/flesh';
import { type Creature, livesIn, mutate } from '../src/creatures/genes';
import { type Body, grow } from '../src/creatures/growth';
import { elementOf } from '../src/creatures/home';
import { type Ground, Life, STEP } from '../src/creatures/life';
import { Animal, depth } from '../src/creatures/animal';
import { chance } from '../src/creatures/exact';
import type { Place } from '../src/creatures/setting';
import { trial } from '../src/creatures/trial';

const all = born as unknown as { name: string; creature: Creature }[];
const sea = all.filter(({ creature }) => livesIn(creature) === 'sea');
const called = (name: string): Creature => structuredClone(all.find((f) => f.name === name)!.creature);
const JETS = ['Jet', 'Octave', 'Nautilus'];
const degrees = (cos: number): number => (Math.acos(Math.min(1, Math.max(-1, cos))) * 180) / Math.PI;
const far = (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
const asleep = (b: Body): Body => ({ ...b, springs: { ...b.springs, beat: new Float64Array(b.springs.beat.length) } });
const live = (life: Life, seconds: number, then = (): void => undefined): void => {
  for (let i = 0; i < seconds / STEP; i++) {
    life.step();
    then();
  }
};

test('thirteen of the first creatures live in the sea, and two of them on its bottom', () => {
  expect(sea).toHaveLength(13);
  expect(sea.filter(({ creature }) => creature.bed).map((f) => f.name)).toEqual(['Sidestep', 'Asterisk']);
  expect(elementOf({ genes: called('Sidestep') })).toBe('sea');
  expect(elementOf({ genes: called('Wader') })).toBe('land');
});

describe('half a minute of swimming', () => {
  test.each(sea)('$name keeps its back up, and no joint folds over', ({ creature }) => {
    const body = grow(creature);
    const life = new Life(body, [0, body.afloat ? 40 : 0, 0]);
    let [tilt, fold] = [0, 1];
    live(life, 30, () => {
      tilt = Math.max(tilt, degrees(life.upward()[1]));
      fold = Math.min(fold, life.folded());
    });
    expect(tilt).toBeLessThan(60);
    expect(fold).toBeGreaterThan(0.3);
  });
});

test('whoever spins in water stops', () => {
  const life = new Life(asleep(grow(called('Lance'))), [0, 40, 0]);
  (life as unknown as { turned(by: number[]): void }).turned([0, 6, 0]); // radians a second
  const before = life.facing();
  live(life, 2);
  const now = life.facing();
  expect(degrees(before[0] * now[0] + before[1] * now[1])).toBeLessThan(60); // it would go round twice
});

test('a jellyfish at rest sinks, and the bottom holds it', () => {
  const ground: Ground = (x) => 0.02 * x;
  const body = grow(called('Bell'));
  const life = new Life(asleep(body), [0, 3, 0], 0, ground);
  const from = life.centre()[1]!;
  live(life, 20);
  expect(life.centre()[1]!).toBeLessThan(from - 0.5);
  for (let i = 0; i < life.at.length; i += 3) expect(life.at[i + 1]! - ground(life.at[i]!, life.at[i + 2]!)).toBeGreaterThan(-0.06);
});

const nothing = (): undefined => undefined;
const water = { ground: () => 0, dry: () => true, dressed: nothing, obstacles: [] } as unknown as Place;
const skins = { skin: () => ({ map: null, bumpMap: null }), field: () => () => 0.5, wearing: (x: string) => x } as unknown as ConstructorParameters<typeof Animal>[3];
const met = (name: string): Animal => {
  const k = called(name);
  return new Animal(k, flesh(grow(k), 24), trial(k).way, skins, 'x', water, [], [], [0, 0, 0], 0, 3);
};

test('one who swims has room under it, and stays near its home', () => {
  const a = met('Lance');
  expect(a.at.y).toBeGreaterThan(depth(a.body) * 0.8);
  a.range.far = 3;
  for (let t = 0; t < 40; t += 0.1) {
    a.moment(0.1);
    expect(Math.hypot(a.at.x, a.at.z)).toBeLessThan(3 + a.body.size);
    expect(a.at.y).toBeGreaterThan(0);
  }
});

test('a squid stops now and then to use its arms, and swims on', () => {
  const a = met('Jet');
  const drives: number[] = [];
  for (let t = 0; t < 40; t += 0.1) {
    a.moment(0.1);
    drives.push(a.life.drive);
  }
  expect(Math.min(...drives)).toBeLessThan(0.1);
  expect(Math.max(...drives.slice(100))).toBeGreaterThan(0.9);
});

test.each(['Jet', 'Glint', 'Bell'])('%s floats in one place for its portrait', (name) => {
  const a = met(name);
  const from = a.at.clone();
  for (let t = 0; t < 20; t += 0.05) a.sit(0.05);
  expect(a.at.distanceTo(from)).toBeLessThan(0.05);
});

describe.each(JETS)('%s', (name) => {
  test('goes with its mantle first and its arms together, and opens them when it stops', () => {
    const body = grow(called(name));
    const life = new Life(body, [0, 40, 0]);
    live(life, 5);
    const from = [...life.centre()];
    live(life, 5);
    const to = [...life.centre()];
    const swims = far(from, to);
    const gathered = life.spread();
    expect(life.leads(to.map((v, k) => v - from[k]!))).toBeGreaterThan(0.85);
    life.drive = 0;
    live(life, 4);
    expect(life.spread()).toBeGreaterThan(gathered * 1.4);
    const rest = [...life.centre()];
    live(life, 5);
    expect(far(rest, life.centre())).toBeLessThan(swims * 0.4);
  });
  test('moves each arm by itself when it rests', () => {
    const body = grow(called(name));
    const life = new Life(body, [0, 40, 0]);
    life.drive = 0;
    live(life, 4);
    const tips = body.rings.flatMap(({ limb }, r) => (body.arms.some((a) => a.arm === limb) && body.rings[r + 1]?.limb !== limb ? [r] : []));
    expect(tips).toHaveLength(8);
    const at = (): number[][] => tips.map((r) => [0, 1, 2].map((k) => life.at[r * 12 + k]! - life.centre()[k]!));
    const before = at();
    live(life, 0.6);
    const moved = at().map((p, i) => far(p, before[i]!));
    expect(Math.max(...moved)).toBeGreaterThan(3 * Math.min(...moved));
  });
});

test('without its jet, a squid hardly moves', () => {
  const body = grow(called('Jet'));
  const gone = (jets: boolean): number => {
    const life = new Life({ ...body, jets }, [0, 40, 0]);
    live(life, 2);
    const from = [...life.centre()];
    live(life, 5);
    return far(from, life.centre());
  };
  expect(gone(false)).toBeLessThan(gone(true) * 0.5);
});

test('the threads of a jellyfish have no muscles', () => {
  for (const name of ['Bell', 'Lantern']) for (const l of called(name).trunk.limbs.filter((x) => x.kind !== 'fin' && x.part.flat > 0.5)) expect([l.part.lift, l.part.sway, l.part.reach].map(Math.abs)).toEqual([0, 0, 0]);
});

test('a body whose joints fold over is refused', () => {
  const k = called('Jet');
  k.trunk.squeeze = 0.35;
  expect(trial(k).able).toBeLessThan(trial(called('Jet')).able);
});

test('young live where their parents do', () => {
  const c = chance(5);
  for (const { creature } of sea) for (let i = 0; i < 10; i++) expect(livesIn(mutate(creature, c, 26))).toBe('sea');
});
