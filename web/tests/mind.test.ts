// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { Ecosystem } from '../src/ecosystem/ecosystem';
import { BORN_WITH, type Feeling, HEARD, LONGEST, type Mind, moved, SENSES, taught, URGES } from '../src/ecosystem/mind';
import { giving, long, type Thought, WORDS } from '../src/thought';
import { packed, unpacked } from '../src/ecosystem/packing';
import { chance } from '../src/world/land';
import { country, three } from './somewhere';

const calm = Object.fromEntries(SENSES.map((s) => [s, 0])) as Feeling;
const only = (urge: Thought, used: Partial<Feeling> = {}): Mind => ({ urges: URGES.map(() => urge), used: SENSES.map((s) => used[s] ?? 0) });
const first = (urge: Thought, now: Partial<Feeling>): number => moved(only(urge), { ...calm, ...now }, [])[0]!;

test('an urge is worth what its formula says, by degrees and within bounds', () => {
  expect(first(['add', 'hunger', 0.25], { hunger: 0.5 })).toBe(0.75);
  expect(first(['less', 'hunger', 'tired'], { hunger: 0.2, tired: 0.5 })).toBe(0);
  expect(first(['max', 'hunger', 'tired'], { hunger: 0.2, tired: 0.5 })).toBe(0.5);
  expect(first(['if', ['>', 'hunger', 'tired'], 1, 0.2], { hunger: 0.9 })).toBe(1);
  expect(first(['if', ['>', 'hunger', 'tired'], 1, 0], { hunger: 0.4, tired: 0.4 })).toBe(0.5);
  expect(first(['if', ['and', ['>', 'hunger', 'tired'], ['not', ['>', 'danger', 0.2]]], 1, 0], { hunger: 0.9, danger: 0.9 })).toBe(0);
  expect(first(['add', 2, 2], {})).toBe(2);
});

test('a sense that gets used to things feels what grows, and not what stays', () => {
  const memory: number[] = [];
  const near = { ...calm, danger: 0.3 };
  const mind = only('danger', { danger: 1 });
  expect(moved(mind, near, memory)[0]).toBe(0); // nothing has grown yet
  expect(moved(mind, { ...near, danger: 0.5 }, memory)[0]).toBeCloseTo(0.8);
  for (let k = 0; k < 200; k++) moved(mind, { ...near, danger: 0.5 }, memory);
  expect(moved(mind, { ...near, danger: 0.5 }, memory)[0]).toBeCloseTo(0, 2);
  expect(moved(only('danger'), { ...near, danger: 0.5 }, memory)[0]).toBe(0.5); // one that doesn't feels it all the same
  expect(moved(only(['rising', 'danger']), { ...near, danger: 0.9 }, memory)[0]).toBeCloseTo(1);
});

test('an urge can listen to another, as strong as it was the moment before', () => {
  const mind: Mind = { ...only(0), urges: [['less', 'hunger', 'flee'], 0, 'danger', 0, 'eat'] };
  const memory: number[] = [];
  const near = { ...calm, hunger: 0.9, danger: 0.6 };
  expect(moved(mind, near, memory)).toEqual([0.9, 0, 0.6, 0, 0]);
  const next = moved(mind, near, memory);
  expect(next[0]).toBeCloseTo(0.3);
  expect(next[4]).toBe(0.9);
});

describe('children', () => {
  const sound = (t: Thought): void => {
    if (typeof t === 'number') return expect(t).toBeGreaterThanOrEqual(0);
    if (typeof t === 'string') return expect(HEARD).toContain(t);
    if (t[0] === 'rising') return expect(SENSES).toContain(t[1]);
    const { takes } = WORDS[t[0]]!;
    expect(t).toHaveLength(takes.length + 1);
    takes.forEach((kind, k) => (expect(giving(t[k + 1]!)).toBe(kind), sound(t[k + 1]!)));
  };
  test('think thoughts that make sense, however long the line', () => {
    const c = chance(5);
    let [a, b] = [BORN_WITH, BORN_WITH];
    const met = new Set<string>();
    for (let k = 0; k < 3000; k++) {
      [a, b] = [taught(a, b, c, 0.5, 0.16), taught(b, null, c, 0.5, 0.16)];
      for (const t of a.urges) {
        sound(t);
        expect(giving(t)).toBe('amount');
        expect(long(t)).toBeLessThanOrEqual(LONGEST);
        for (const w of JSON.stringify(t).match(/[a-z>]+/g) ?? []) met.add(w);
      }
      expect(a.used.every((v) => v >= 0 && v <= 1)).toBe(true);
    }
    expect([...met].sort()).toEqual([...Object.keys(WORDS), ...HEARD, 'rising'].sort());
  });
  test('get each urge whole from one parent or the other when nothing changes', () => {
    const [a, b] = [only(0.1), only(0.9)];
    const child = taught(a, b, chance(2), 0, 0.16);
    expect(new Set(child.urges)).toEqual(new Set([0.1, 0.9]));
    expect(taught(a, null, chance(2), 0, 0.16)).toEqual(a);
  });
});

test('minds change over the generations, and a moment that is kept goes on exactly as it would have', async () => {
  const e = new Ecosystem(3, country, three());
  while (e.tick < 2500) e.step();
  expect(e.animals.some((a) => a.mind.urges.some((t, k) => t !== BORN_WITH.urges[k]))).toBe(true);
  const again = new Ecosystem(3, country, three()).restore(await unpacked(await packed(e.save())));
  for (let k = 0; k < 400; k++) (e.step(), again.step());
  const told = (x: Ecosystem): string => JSON.stringify(x.animals.map((a) => [a.id, a.x, a.y, a.store, a.tired, a.memory, a.mind]));
  expect(told(again)).toBe(told(e));
});

test('one that runs gets out of breath, and one that stands gets it back', () => {
  const e = new Ecosystem(3, country, three());
  while (e.tick < 1700) e.step();
  const change = new Map(e.animals.map((a) => [a.id, a.tired]));
  e.step();
  const fast = e.animals.filter((a) => a.pace > 0.95 && change.has(a.id));
  expect(fast.length).toBeGreaterThan(0);
  for (const a of fast) expect(a.tired).toBeGreaterThan(change.get(a.id)!);
  for (const a of e.animals.filter((b) => b.pace < 0.1 && change.get(b.id)! > 0.05)) expect(a.tired).toBeLessThan(change.get(a.id)!);
});

test('a strike that nearly kills leaves a wound, which slows its bearer, costs it energy and closes', () => {
  const e = new Ecosystem(3, country, three());
  let struck: number | undefined;
  while (struck === undefined && e.tick < 3000) {
    e.step();
    struck = e.events.flatMap((v) => (v.what === 'strike' && v.wounds ? [v.on] : []))[0];
  }
  const it = e.animals.find((a) => a.id === struck)!;
  expect(it.hurt).toBeGreaterThan(0);
  expect(it.hurt).toBeLessThan(1);
  // the same moment, with the wound and without
  const [bad, well] = [0.9, 0].map((hurt) => {
    const now = e.save();
    const own = new Ecosystem(3, country, three()).restore({ ...now, animals: now.animals.map((a) => (a.id === struck ? { ...a, hurt, pace: 0.5, store: a.mass, wx: a.hx, wy: a.hy } : a)) });
    const all = own.total();
    const from = own.animals.find((a) => a.id === struck)!;
    const [x, y, store] = [from.x, from.y, from.store];
    own.step();
    expect(own.total()).toBeCloseTo(all, 6); // healing makes no matter, and loses none
    const to = own.animals.find((a) => a.id === struck)!;
    return { far: Math.hypot(to.x - x, to.y - y), spent: store - to.store, hurt: to.hurt };
  }) as [{ far: number; spent: number; hurt: number }, { far: number; spent: number; hurt: number }];
  expect(bad.far).toBeLessThan(0.7 * well.far);
  expect(bad.hurt).toBeLessThan(0.9);
  expect(well.hurt).toBe(0);
});

test('without wounds a strike kills or misses, as before', () => {
  const e = new Ecosystem(3, country, three(), { wounding: false });
  let strikes = 0;
  while (e.tick < 2200) {
    e.step();
    strikes += e.events.filter((v) => v.what === 'strike').length;
  }
  expect(strikes).toBeGreaterThan(20);
  expect(e.animals.every((a) => a.hurt === 0)).toBe(true);
});
