// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { type Kin, MOST, family, line, sitters, stand } from '../src/creatures/family';
import { chance } from '../src/creatures/exact';

const kin = (key: string, ...parents: string[]): Kin => ({ key, parents });
/** Creatures in the order they were born, each of nobody, one or two of those before it. */
const tribe = (many: number, seed: number): Kin[] => {
  const c = chance(seed);
  const all: Kin[] = [];
  for (let i = 0; i < many; i++) {
    const pick = (): string => all[Math.floor(c() * all.length)]!.key;
    all.push(kin(`k${i}`, ...(i > 1 && c() < 0.85 ? new Set(c() < 0.4 ? [pick(), pick()] : [pick()]) : [])));
  }
  return all;
};
const small = [kin('a'), kin('b'), kin('stranger'), kin('a1', 'a'), kin('a2', 'a'), kin('ab', 'a2', 'b'), kin('late', 'ab', 'a')];

test('a family is everyone tied by descent, and nobody else', () => {
  for (const key of ['a', 'b', 'a1', 'late']) expect(family(key, small).map((k) => k.key)).toEqual(['a', 'b', 'a1', 'a2', 'ab', 'late']);
  expect(family('stranger', small)).toEqual([kin('stranger')]);
  expect(family('nobody', small)).toEqual([]);
});

test('the line of one is itself and all of its ancestors', () => {
  expect([...line('ab', small)].sort()).toEqual(['a', 'a2', 'ab', 'b']);
  expect([...line('a', small)]).toEqual(['a']);
});

describe('who sits for a family portrait', () => {
  const seated = (key: string, all: Kin[]): Record<string, string[]> | null => {
    const rows = sitters(key, all);
    return rows && Object.fromEntries(Object.entries(rows).map(([row, some]) => [row, some.map((k) => k.key)]));
  };

  test('a parent sits with the other parent, their young, and the parents of both', () => {
    expect(seated('a2', small)).toEqual({ grand: ['a'], parents: ['a2', 'b'], young: ['ab'] });
    expect(seated('ab', small)).toEqual({ grand: ['a2', 'b'], parents: ['ab', 'a'], young: ['late'] });
  });

  test('one without young sits among its brothers and sisters, before its parents', () => {
    const all = [kin('m'), kin('f'), kin('x', 'm', 'f'), kin('half', 'm'), kin('y', 'm', 'f')];
    expect(seated('y', all)).toEqual({ grand: [], parents: ['m', 'f'], young: ['x', 'half', 'y'] });
  });

  test('one without relatives has no family portrait', () => {
    expect(sitters('stranger', small)).toBeNull();
    expect(sitters('nobody', small)).toBeNull();
    expect(sitters('x', [kin('x', 'forgotten')])).toBeNull();
  });

  test('those there is no room for are the oldest and the half-brothers, never the one it is about', () => {
    const all = [kin('m'), kin('f'), kin('o'), kin('me', 'm', 'f'), ...Array.from({ length: 5 }, (_, i) => kin(`h${i}`, 'm', 'o')), ...Array.from({ length: 7 }, (_, i) => kin(`k${i}`, 'm', 'f'))];
    expect(seated('me', all)!.young).toEqual(['me', 'k2', 'k3', 'k4', 'k5', 'k6']);
    expect(seated('m', all)).toEqual({ grand: [], parents: ['m', 'f'], young: ['k1', 'k2', 'k3', 'k4', 'k5', 'k6'] });
  });

  test.each([1, 2, 3, 4, 5])('in any family, each sits once, and the one it is about is there (%i)', (seed) => {
    const all = tribe(40, seed);
    for (const { key, parents } of all) {
      const rows = sitters(key, all);
      expect(!!rows).toBe(parents.length > 0 || all.some((k) => k.parents.includes(key)));
      if (!rows) continue;
      const keys = [...rows.grand, ...rows.parents, ...rows.young].map((k) => k.key);
      expect(new Set(keys).size).toBe(keys.length);
      expect(keys).toContain(key);
      expect(rows.young.length).toBeGreaterThan(0);
      expect(rows.young.length).toBeLessThanOrEqual(MOST.young);
      expect(rows.grand.length).toBeLessThanOrEqual(MOST.grand);
      for (const k of rows.young) expect(k.parents.some((p) => rows.parents.some((x) => x.key === p))).toBe(true);
    }
  });
});

describe('where each one stands', () => {
  test.each(Array.from({ length: 24 }, (_, i) => [1 + i * 2, i + 1]))('a tribe of %i', (many, seed) => {
    const all = tribe(many, seed);
    const { stands, stems, generations, wide } = stand(all);
    expect(stands.size).toBe(many);
    const rows = Array.from({ length: generations }, (): number[] => []);
    for (const k of all) {
      const s = stands.get(k.key)!;
      for (const p of k.parents) expect(stands.get(p)!.generation).toBeLessThan(s.generation);
      expect(s.across).toBeGreaterThanOrEqual(0);
      expect(s.across).toBeLessThanOrEqual(wide - 1 + 1e-9);
      rows[s.generation]!.push(s.across);
    }
    expect(stems.length).toBe(all.flatMap((k) => k.parents).length);
    // a stem that passes a generation keeps clear of everyone there
    for (const { from, to, way } of stems) {
      expect(way.map((w) => w.generation)).toEqual(Array.from({ length: stands.get(to)!.generation - stands.get(from)!.generation - 1 }, (_, i) => stands.get(from)!.generation + 1 + i));
      for (const w of way) rows[w.generation]!.push(w.across);
    }
    for (const row of rows) {
      expect(row.length).toBeGreaterThan(0);
      row.sort((a, b) => a - b).forEach((x, i) => i && expect(x - row[i - 1]!).toBeGreaterThan(1 - 1e-9));
    }
  });

  test('stems do not cross where they need not', () => {
    const all = [kin('q'), kin('r'), kin('q5', 'q'), kin('q3', 'q'), kin('r2', 'r'), kin('q36', 'q3'), kin('m', 'q3', 'r2'), kin('m1', 'm'), kin('m4', 'm')];
    const { stands } = stand(all);
    const stems = all.flatMap((k) => k.parents.map((p) => [stands.get(p)!, stands.get(k.key)!] as const));
    for (const [a, b] of stems) for (const [c, d] of stems) if (a.generation === c.generation && b.generation === d.generation) expect((a.across - c.across) * (b.across - d.across)).toBeGreaterThanOrEqual(-1e-9);
  });

  test('a parent stands in the middle of its young', () => {
    const { stands } = stand([kin('a'), kin('1', 'a'), kin('2', 'a'), kin('3', 'a')]);
    expect(stands.get('a')!.across).toBeCloseTo(stands.get('2')!.across);
  });
});
