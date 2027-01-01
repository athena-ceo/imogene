// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import * as THREE from 'three';
import { describe, expect, test } from 'vitest';
import { chance, sin } from '../src/creatures/exact';
import { flesh, Pose } from '../src/creatures/flesh';
import born from '../src/creatures/founders.json';
import { livesIn, count, type Creature, mate, mutate, random, unlike, written, type Genes, genesOf, same } from '../src/creatures/genes';
import { type Body, grow } from '../src/creatures/growth';
import { Life, outside } from '../src/creatures/life';
import { conceive, serve } from '../src/creatures/nursery';
import { read } from '../src/creatures/spoken';
import type { Obstacle } from '../src/world/land';
import { type Mover, steer, tempo } from '../src/creatures/steer';
import { ALL_FIRST, FIRST_ONES } from '../src/creatures/tally';
import { ability, ahead, gaze, trial } from '../src/creatures/trial';

const founders = born as unknown as { name: string; creature: Creature }[];
const called = (name: string): Creature => founders.find((f) => f.name === name)!.creature;
const many = (n: number, seed = 3): Creature[] => {
  const c = chance(seed);
  return Array.from({ length: n }, () => random(c, 20));
};
const land = founders.filter(({ creature }) => livesIn(creature) === 'land');
const asleep = (b: Body): Body => ({ ...b, springs: { ...b.springs, beat: new Float64Array(b.springs.beat.length) } });

test('the home page and the guide say how many there are at first', () => {
  expect(FIRST_ONES.land).toBe(land.length);
  expect(ALL_FIRST).toBe(founders.length);
});

test('its own sine is right', () => {
  for (let x = -20; x < 20; x += 0.013) expect(sin(x)).toBeCloseTo(Math.sin(x), 8);
});

describe('genes', () => {
  test('children stay within what a creature can be, over many generations', () => {
    const c = chance(8);
    for (const first of many(12)) {
      let k = first;
      for (let i = 0; i < 25; i++) k = i % 5 ? mutate(k, c, 20, 1) : mate(k, first, c);
      expect(count(k.trunk)).toBeLessThanOrEqual(30);
      expect(k.trunk.radius).toBeGreaterThan(0);
      expect([...grow(k).points].every(Number.isFinite)).toBe(true);
      expect(written(k)).toContain('(creature');
    }
  });

  test('a parent is not changed by its children, and the same seed gives the same child', () => {
    const [k] = many(1) as [Creature];
    const before = structuredClone(k);
    expect(mutate(k, chance(5), 20)).toEqual(mutate(k, chance(5), 20));
    expect(k).toEqual(before);
  });

  test('a body can be kept while its movement varies', () => {
    const c = chance(4);
    for (const { creature } of founders) {
      const child = mutate(creature, c, 20, 1, 'kept');
      expect(unlike(creature, child)).toBeGreaterThan(0);
      expect([...grow(child).points]).toEqual([...grow(creature).points]);
    }
  });
});

describe('life', () => {
  test('hair goes where its body goes, and weighs nothing', () => {
    const bare = called('Pip');
    const tufts = read({ trunk: { limbs: [{ from: 0.2, to: 0.8, rows: 4, around: 1, out: 1.5, kind: 'spine', part: { length: 0.3, radius: 0.03 } }] } }, 0).trunk.limbs[0]!;
    const hairy = { ...bare, trunk: { ...bare.trunk, limbs: [...bare.trunk.limbs, tufts] } };
    const [a, b] = [new Life(grow(bare)), new Life(grow(hairy))];
    const { living, rings } = b.body;
    expect([living, a.body.living]).toEqual([a.body.rings.length, a.body.rings.length]);
    expect(rings.length).toBeGreaterThan(living);
    const roots = rings.flatMap((r, i) => (i >= living && r.on >= 0 ? [[i, r.on] as const] : []));
    const gaps = (at: Float64Array): number[] => roots.map(([i, on]) => Math.hypot(...[0, 1, 2].map((d) => [0, 3, 6, 9].reduce((s, c) => s + at[i * 12 + c + d]! - at[on * 12 + c + d]!, 0) / 4)));
    const [was, first] = [gaps(b.at), b.at.slice()];
    for (let i = 0; i < 200; i++) (a.step(), b.step());
    expect([...b.at.slice(0, living * 12)]).toEqual([...a.at]);
    expect(b.at.at(-1)).not.toBeCloseTo(first.at(-1)!, 1);
    expect(roots).toHaveLength(4);
    gaps(b.at).forEach((g, i) => expect(g).toBeCloseTo(was[i]!, 6));
  });

  test('the same creature lives the same life', () => {
    const live = (): number[] => {
      const l = new Life(grow(called('Reverie')));
      for (let i = 0; i < 200; i++) l.step();
      return [...l.at];
    };
    expect(live()).toEqual(live());
  });

  test.each(founders)('$name stays where it is when its muscles sleep', ({ creature }) => {
    const body = { ...asleep(grow(creature)), rises: false, arms: [] }; // a jellyfish would sink, and arms are drawn together
    const life = new Life(body, [0, body.afloat ? 40 : 0, 0]);
    life.tread = 0; // one that flies stands on its legs
    for (let i = 0; i < (livesIn(creature) === 'air' ? 600 : 120); i++) life.step();
    const from = [...life.centre()];
    for (let i = 0; i < 400; i++) life.step();
    expect(Math.hypot(...[...life.centre()].map((v, i) => v - from[i]!))).toBeLessThan(0.02 * body.size);
  });

  test.each(founders)('$name can move', ({ creature }) => {
    const { able, fault } = ability(creature);
    expect(fault).toBeUndefined();
    expect(able).toBeGreaterThan(livesIn(creature) === 'land' ? 0.25 : 0.12); // a feather star is in no hurry
  });

  test('what does not move, or falls apart, is not able', () => {
    const still = structuredClone(called('Reverie'));
    const stiffen = (p: Creature['trunk']): void => {
      p.hard = true;
      p.limbs.forEach((l) => stiffen(l.part));
    };
    stiffen(still.trunk);
    expect(trial(still)).toMatchObject({ able: 0, fault: 'still' });
  });
});

describe('flesh', () => {
  test.each(founders)('the skin of $name is closed, and follows its body', ({ creature }) => {
    const body = grow(creature);
    const { position, index, weights } = flesh(body);
    const sides = new Map<string, number>();
    for (let i = 0; i < index.length; i += 3)
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) {
        const [p, q] = [index[i + a]!, index[i + b]!];
        const key = p < q ? `${p} ${q}` : `${q} ${p}`;
        sides.set(key, (sides.get(key) ?? 0) + 1);
      }
    expect([...sides.values()].every((n) => n % 2 === 0)).toBe(true);
    expect(position.length).toBeGreaterThan(3000);
    for (let i = 0; i < weights.length; i += 4) expect(weights[i]! + weights[i + 1]! + weights[i + 2]! + weights[i + 3]!).toBeCloseTo(1, 4);
    const still = new Float32Array(body.rings.length * 16);
    new Pose(body).write(body.points, still);
    still.forEach((v, i) => expect(v).toBeCloseTo(i % 16 % 5 ? 0 : 1, 4));
  });
});

test.each([0.25, 0.6, 0.95])('young wear the skin of their parent, but for one now and then, changed by %s', (much) => {
  const c = chance(70);
  const young = land.flatMap(({ creature }) => Array.from({ length: 60 }, () => ({ creature, child: conceive({ parents: [creature], much, skins: 60 }, c) }))).filter(({ child }) => child);
  expect(young.length).toBeGreaterThan(200);
  const worn = young.filter(({ creature, child }) => child!.skin === creature.skin).length / young.length;
  expect(Math.abs(worn - (1 - 0.35 * much))).toBeLessThan(0.08); // as often as it should, but for chance
});

test('a child asked for can move, and is not its parent again', () => {
  const parent = called('Hundred');
  const { creature } = serve({ kind: 'child', parents: [parent], seed: 12, much: 0.5, skins: 20 });
  expect(unlike(parent, creature)).toBeGreaterThan(0.5);
  expect(trial(creature).able).toBeGreaterThan(0);
});

describe('weight over feet', () => {
  test('a middle is inside its feet, or so far outside', () => {
    expect(outside([[1, 1], [1, -1], [-1, 1], [-1, -1]])).toBe(0);
    expect(outside([[1, 1], [1, -1], [3, 0]])).toBeCloseTo(1, 9);
    expect(outside([[0, 1], [0, -1]])).toBeCloseTo(0, 9); // two feet, side by side under it
    expect(outside([[0.4, 1], [0.4, -1]])).toBeCloseTo(0.4, 9);
    expect(outside([[3, 4]])).toBeCloseTo(5, 9);
    expect(outside([])).toBe(Infinity);
  });
  test.each(land)('$name stands by itself', ({ creature }) => expect(trial(creature).able).toBeGreaterThan(0));
  test.each(['Antler', 'Prowler', 'Tusker'])('%s without its front legs falls on its face, however good its sense of balance', (name) => {
    const k = structuredClone(called(name));
    k.balance = 1;
    k.trunk.limbs.splice(k.trunk.limbs.findIndex((l) => l.kind === 'leg'), 1);
    const life = new Life(grow(k));
    life.weigh();
    for (let i = 0; i < 300; i++) life.step();
    expect(life.toppling()).toBeGreaterThan(0.06 * life.body.size);
    expect(trial(k).able).toBe(0);
  });
});

describe('on the ground', () => {
  const steep = { level: 0, uphill: 0.2, aside: -0.15 };
  const hill = (rise: number) => (x: number, z: number): number => rise * z + 0.05 * sin(x);
  const under = (l: Life, ground: (x: number, z: number) => number): number => {
    let deep = 0;
    for (let i = 0; i < l.at.length; i += 3) deep = Math.max(deep, ground(l.at[i]!, l.at[i + 2]!) - l.at[i + 1]!);
    return deep;
  };

  test.each(land.flatMap((f) => Object.entries(steep).map(([slope, rise]) => ({ ...f, slope, rise }))))('$name stands on it and not in it, $slope', ({ creature, rise }) => {
    const ground = hill(rise);
    const l = new Life(grow(creature), [0, ground(0, 0), 0], 0.4, ground);
    expect(under(l, ground)).toBeLessThan(0.01);
    for (let i = 0; i < 120; i++) l.step();
    expect(under(l, ground)).toBeLessThan(0.05);
    expect(l.strain()).toBeLessThan(1.5);
  });

  test.each(land)('$name, folded up, stretches and stands where it is, facing as it did', ({ creature }) => {
    const l = new Life(grow(creature), [5, 0, 5], 0.8);
    const [stood, facing, [x, , z]] = [l.at.slice(), l.facing(), [...l.centre()] as [number, number, number]];
    const trunk = l.body.trunk * 12;
    for (let i = trunk + 1; i < l.at.length; i += 3) l.at[i]! *= 0.2; // its limbs, not its trunk
    l.mend(1);
    l.at.forEach((v, i) => expect(v).toBeCloseTo(stood[i]!, 6));
    expect(l.facing()[0]).toBeCloseTo(facing[0], 6);
    expect(l.centre()[0]).toBeCloseTo(x, 6);
    expect(l.centre()[2]).toBeCloseTo(z, 6);
  });

  test.each(land)('$name and its young go where their eyes are', ({ creature }) => {
    const young = [0, 1, 2].map((i) => serve({ kind: 'child', parents: [creature], seed: 30 + i, much: 0.3 + 0.3 * i, skins: 20 }));
    for (const { creature: k, way } of [{ creature, way: trial(creature).way }, ...young]) {
      const look = gaze(new Life(grow(k)));
      if (look) expect(ahead(way, look)).toBeGreaterThan(0.45);
    }
  });

  test('its trial says which way it goes, whichever way it faces', () => {
    const { creature } = land.find((f) => f.name === 'Pip')!;
    const { way } = trial(creature);
    for (const turned of [0, 1, 2.5, -2]) {
      const l = new Life(grow(creature), [0, 0, 0], turned);
      for (let i = 0; i < 150; i++) l.step();
      const [from, [c, s]] = [[...l.centre()], l.facing()];
      for (let i = 0; i < 120; i++) l.step();
      const [x, z] = [l.centre()[0]! - from[0]!, l.centre()[2]! - from[2]!];
      const told = [way[0] * c - way[1] * s, way[0] * s + way[1] * c];
      expect((x * told[0]! + z * told[1]!) / (Math.hypot(x, z) * Math.hypot(...way))).toBeGreaterThan(0.7);
    }
  });
});

describe('a herd', () => {
  const one = (x: number, z: number, gx = 0, gz = 1): Mover => ({ at: new THREE.Vector3(x, 0, z), going: new THREE.Vector3(gx, 0, gz), size: 1 });
  const north = new THREE.Vector3(0, 0, 50);
  const wish = (me: Mover, herd: Mover[] = [], others: Mover[] = [], stones: Obstacle[] = []): THREE.Vector3 => steer(me, north, [me, ...herd], others, stones);

  test('what is low is swum over, and what is high is gone round', () => {
    const coral = { x: 0.2, z: 1, r: 0.8 };
    const over = (top: number): number => {
      const me = one(0, 0);
      me.at.y = 2;
      return wish(me, [], [], [{ ...coral, top }]).x;
    };
    expect(over(1)).toBe(0);
    expect(over(3)).toBeLessThan(0);
    expect(wish(one(0, 0), [], [], [coral]).x).toBeLessThan(0);
  });
  test('one alone goes where it means to', () => expect(wish(one(0, 0)).normalize().z).toBeCloseTo(1, 5));
  test('neighbours too close are kept clear of', () => expect(wish(one(0, 0), [one(0.2, 0)]).x).toBeLessThan(0));
  test('neighbours further off are drawn near to', () => expect(wish(one(0, 0), [one(5, 0)]).x).toBeGreaterThan(0));
  test('it goes the way its neighbours go', () => expect(wish(one(0, 0), [one(-2, 0, 1, 0), one(2, 0, 1, 0)]).x).toBeGreaterThan(0.5));
  test('one who has lost sight of them makes for the nearest', () => expect(wish(one(0, 0), [one(-30, 0), one(60, 0)]).normalize().x).toBeCloseTo(-1, 5));
  test('strangers and stones are gone around', () => {
    expect(wish(one(0, 0), [], [one(0.3, 0.5)]).x).toBeLessThan(0);
    expect(wish(one(0, 0), [], [], [{ x: -0.5, z: 1, r: 0.5 }]).x).toBeGreaterThan(0);
  });
  test('whoever is behind hurries, whoever is ahead waits, and one alone keeps its pace', () => {
    const [first, last] = [one(0, 4), one(0, 0)];
    expect(tempo(last, [first, last])).toBeGreaterThan(1);
    expect(tempo(first, [first, last])).toBeLessThan(1);
    expect(tempo(first, [first])).toBe(1);
  });
});

test('genes are the same in whatever order they are written, and with another skin', () => {
  const turned = (v: unknown): unknown => (Array.isArray(v) ? v.map(turned) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, turned(x)])) : v);
  const [a, b] = land.map(({ creature }) => creature) as [Creature, Creature];
  expect(same(genesOf(a), turned(genesOf({ ...a, skin: 3 })) as Genes)).toBe(true);
  expect(same(genesOf(a), genesOf(b))).toBe(false);
  expect(same(genesOf(a), genesOf({ ...a, pace: a.pace + 0.01 }))).toBe(false);
});
