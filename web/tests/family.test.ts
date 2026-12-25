// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { type Kin, family, line, stand } from '../src/creatures/family';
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
