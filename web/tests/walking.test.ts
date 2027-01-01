// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Bones, knees, balance, scales and mouths: what lets a creature stand, walk or slither, and call.
import { describe, expect, test } from 'vitest';
import { ShaderLib } from 'three';
import { PUPILS, drawn } from '../src/creatures/drawn';
import { chance } from '../src/creatures/exact';
import { FIRST } from '../src/creatures/founders';
import born from '../src/creatures/founders.json';
import { type Creature, livesIn, mate, mutate } from '../src/creatures/genes';
import { type Body, grow } from '../src/creatures/growth';
import { Life } from '../src/creatures/life';
import { head } from '../src/creatures/mouth';
import { trial } from '../src/creatures/trial';

const land = (born as unknown as { name: string; creature: Creature }[]).filter(({ creature }) => livesIn(creature) === 'land');
const walkers = land.map((f) => ({ ...f, body: grow(f.creature) })).filter(({ body }) => body.feet.length);
const spined = land.filter(({ creature }) => creature.balance > 0);
const slither = land.find((f) => f.name === 'Slither')!.creature;
type V = [number, number, number];
const middle = (at: ArrayLike<number>, r: number): V => [0, 1, 2].map((k) => (at[r * 12 + k]! + at[r * 12 + 3 + k]! + at[r * 12 + 6 + k]! + at[r * 12 + 9 + k]!) / 4) as V;
const apart = (a: V, b: V): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const legs = (b: Body): number[][] => b.feet.map((foot) => b.rings.flatMap((r, i) => (r.limb === b.rings[foot]!.limb ? [i] : [])));
const asleep = (b: Body): Body => ({ ...b, springs: { ...b.springs, beat: new Float64Array(b.springs.beat.length) } });
/** How far a leg is bent where each of its rings is, in radians. */
const bends = (at: ArrayLike<number>, leg: number[]): number[] =>
  leg.slice(1, -1).map((_, i) => {
    const [a, b, c] = [0, 1, 2].map((k) => middle(at, leg[i + k]!)) as [V, V, V];
    const dot = (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) + (b[2] - a[2]) * (c[2] - b[2]);
    return Math.acos(Math.min(1, dot / (apart(a, b) * apart(b, c))));
  });

describe('legs', () => {
  test('all but the snail and the snake have some, and a swimmer has none', () => {
    expect(land.filter(({ creature }) => !grow(creature).feet.length).map((f) => f.name).sort()).toEqual(['Carrier', 'Slither']);
    expect(grow({ ...land[0]!.creature, afloat: true }).feet).toEqual([]);
  });

  test.each(walkers)('$name stands on them without sagging', ({ body }) => {
    const l = new Life(asleep(body));
    const height = (r: number): number => middle(l.at, r)[1];
    const tall = height(body.trunk >> 1);
    const long = legs(body).map((leg) => apart(middle(l.at, leg[0]!), middle(l.at, leg.at(-1)!)));
    for (let i = 0; i < 240; i++) l.step();
    expect(height(body.trunk >> 1) / tall).toBeGreaterThan(0.6);
    legs(body).forEach((leg, i) => expect(apart(middle(l.at, leg[0]!), middle(l.at, leg.at(-1)!)) / long[i]!).toBeGreaterThan(0.93));
  });

  test.each(walkers)('$name bends them at the hips and the knees, and nowhere else', ({ creature, body }) => {
    const l = new Life(body);
    const mine = legs(body);
    const was = mine.map((leg) => bends(body.points, leg));
    const most = was.map((b) => b.map(() => 0));
    for (let i = 0; i < 200; i++) {
      l.step();
      if (i > 90) mine.forEach((leg, j) => bends(l.at, leg).forEach((b, k) => (most[j]![k] = Math.max(most[j]![k]!, Math.abs(b - was[j]![k]!)))));
    }
    // a knee is felt at the ring on each side of it, so a leg with two has few others: those with none have only a hip
    const joints = Math.max(...creature.trunk.limbs.map((f) => f.part.joints));
    for (const b of most) expect([...b].sort((x, y) => x - y)[0]!).toBeLessThan(joints ? 0.3 : 0.35);
  });

  test.each(walkers)('$name sets its feet down where they stay, with a steady back', ({ creature }) => {
    expect(trial(creature).grace).toBeGreaterThan(0.4);
  });
});

describe('balance', () => {
  test.each(spined)('$name comes back up when it is tipped, and one with no such sense does not', ({ creature }) => {
    const left = [creature.balance, 0].map((balance) => {
      const l = new Life({ ...asleep(grow(creature)), balance }, [0, 0.4, 0]);
      l.turnBy([0, 0, 1], 0.5);
      const tipped = l.upward()[1];
      for (let i = 0; i < 20; i++) l.step();
      return l.upward()[1] - tipped;
    });
    expect(left[0]!).toBeGreaterThan(0.03);
    expect(left[0]!).toBeGreaterThan(left[1]! - 0.02);
  });

  test.each(spined)('$name is not carried anywhere by it', ({ creature }) => {
    const l = new Life({ ...asleep(grow(creature)), afloat: false }, [0, 0, 0], 0);
    for (let i = 0; i < 120; i++) l.step();
    const [x, , z] = [...l.centre()] as V;
    for (let i = 0; i < 300; i++) l.step();
    expect(Math.hypot(l.centre()[0]! - x, l.centre()[2]! - z)).toBeLessThan(0.1);
  });
});

describe('a snake', () => {
  test('winds along, head first, with nothing but bends from side to side', () => {
    const winds = (p: Creature['trunk']): boolean => !p.lift && !p.reach && !p.squeeze && p.limbs.every((l) => winds(l.part));
    expect(winds(slither.trunk)).toBe(true);
    const { able, way } = trial(slither);
    expect(able).toBeGreaterThan(1);
    expect(Math.abs(way[0])).toBeGreaterThan(Math.abs(way[1]));
  });

  test('its scales let it slide along itself further than sideways', () => {
    const slide = (along: number, across: number): number => {
      const l = new Life(asleep(grow({ ...slither, balance: 0 })));
      for (let i = 0; i < 60; i++) l.step();
      const [x, , z] = [...l.centre()] as V;
      l.push(across, along);
      for (let i = 0; i < 90; i++) l.step();
      return Math.hypot(l.centre()[0]! - x, l.centre()[2]! - z);
    };
    expect(slide(1.5, 0)).toBeGreaterThan(3 * slide(0, 1.5));
  });
});

describe('heads and mouths', () => {
  test.each(land)('$name has its mouth where its eyes are, at the front', ({ creature }) => {
    const body = grow(creature);
    const { tip, way, rings } = head(body);
    expect(rings.length).toBeGreaterThan(1);
    expect(way.length()).toBeCloseTo(1, 5);
    // born, it faces along z
    const back = middle(body.points, body.trunk - 1)[2];
    expect(tip.z).toBeGreaterThan(back);
    if (body.eyes.length) expect(Math.min(...body.eyes.map((e) => tip.distanceTo({ x: middle(body.points, e.ring)[0], y: middle(body.points, e.ring)[1], z: middle(body.points, e.ring)[2] } as never)))).toBeLessThan(0.45 * body.size);
  });

  test('are inherited, and change within what a mouth can be', () => {
    const [a, b] = [FIRST.antler!, FIRST.stalker!];
    const c = chance(5);
    let changed = 0;
    for (let i = 0; i < 60; i++) {
      const child = mutate(mate(a, b, c), c, 20, 0.6);
      for (const v of Object.values(child.mouth)) expect(v >= 0 && v <= 1).toBe(true);
      if (JSON.stringify(child.mouth) !== JSON.stringify(a.mouth) && JSON.stringify(child.mouth) !== JSON.stringify(b.mouth)) changed++;
    }
    expect(changed).toBeGreaterThan(10);
  });
});

describe('eyes', () => {
  const eyes = (n: string): Creature => land.find((f) => f.name === n)!.creature;
  test('a pupil is inherited, and changes only now and then', () => {
    for (const n of ['Slither', 'Antler', 'Dome']) {
      const c = chance(5);
      const young = Array.from({ length: 60 }, () => mutate(eyes(n), c, 24).pupil);
      expect(new Set([...young, 0, 1, 2])).toEqual(new Set([0, 1, 2]));
      const same = young.filter((p) => p === eyes(n).pupil).length;
      expect(same).toBeGreaterThan(40);
      expect(same).toBeLessThan(60);
    }
  });
  test('a child of two has the pupil of either', () => {
    const c = chance(6);
    const young = Array.from({ length: 30 }, () => mate(eyes('Slither'), eyes('Dome'), c).pupil);
    expect(new Set(young)).toEqual(new Set([0, 2]));
  });
  test('the first creatures have every kind of pupil', () => {
    expect(new Set(land.map((f) => f.creature.pupil))).toEqual(new Set(PUPILS.map((_, i) => i)));
  });
});

test('a material is drawn in tones, with pen lines where they are asked for', () => {
  const s = { fragmentShader: ShaderLib.standard.fragmentShader };
  drawn(s, 'here*2.');
  expect(s.fragmentShader).toContain('at=here*2.');
  expect(s.fragmentShader.indexOf('here*2.')).toBeLessThan(s.fragmentShader.indexOf('#include <opaque_fragment>'));
});
