// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import type { Form } from '../src/silica/form';
import { GENES, type Gene, type Genome } from '../src/silica/genome';
import { grown } from '../src/silica/grow';
import { laced } from '../src/silica/lace';
import { lookOf } from '../src/silica/look';
import { tiled } from '../src/silica/tiles';

const reef = (line: number[], mesh = 0.5, reach = 0.6): Genome => lookOf(line, [mesh, reach, 0, 0, 0]);
const firsts = [1, 2, 3, 4, 5, 6].map((id) => grown(reef([id])));

test('tiles close over a ball, a ring, a knot and two strands, whatever their holes', () => {
  const euler = (form: Form): number => {
    const { tiles, corners } = tiled(form, { tiles: 500, relax: 8, grade: 0, seed: 2 });
    return corners.length - tiles.reduce((m, t) => m + t.near.length, 0) / 2 + tiles.length;
  };
  expect([['ball', 0.9], ['ring', 0.75, 0.3], ['knot', 2, 3, 0.2], ['helix', 2, 1.25, 0.55, 0.19]].map((f) => euler(f as Form))).toEqual([2, 0, 0, 4]);
});

describe('a skeleton', () => {
  test('is built tile by tile, each beside an older one but for the first of a piece', () => {
    for (const { tiles, built, many } of firsts) {
      expect(many).toBeGreaterThan(60);
      tiles.forEach((t, i) => {
        for (const j of t.near) expect(tiles[j]!.near).toContain(i);
        if (built[i]! > 0) expect(t.near.some((j) => built[j]! >= 0 && built[j]! <= built[i]!)).toBe(true);
      });
    }
  });

  test('finds every gram of its silica and energy again at the end', () => {
    for (const { books: b } of firsts) {
      expect(b.spent).toBeGreaterThan(0);
      expect(b.silica0 - b.left - b.spent).toBeCloseTo(0, 1);
      expect(b.energy0 - b.food - b.energy - b.upkeep - b.spent).toBeCloseTo(0, 6);
    }
  });

  test('has spines that stand apart', () => {
    const { spines, tiles } = grown(reef([1], 0, 1));
    const has = new Set(spines.map((s) => s.i));
    expect(has.size).toBeGreaterThan(3);
    for (const i of has) for (const j of tiles[i]!.near) for (const k of [j, ...tiles[j]!.near]) expect(k !== i && has.has(k)).toBe(false);
  });

  test('stands on its tiles, never on a spine', () => {
    for (let id = 1; id <= 12; id++) {
      const { kind, position } = laced(grown(reef([id], 0.4, 0.7)), { rings: 4, sides: 10 });
      const lowest = (spine: number): number => position.reduce((m, y, k) => (k % 3 === 1 && kind[((k - 1) / 3) * 2] === spine ? Math.min(m, y) : m), Infinity);
      expect(lowest(1)).toBeGreaterThan(lowest(0) + 0.05);
    }
  });

  test('is one surface of real points, coarser from afar, and the same for the same genes', () => {
    for (const s of firsts) {
      const [near, far] = [laced(s, { rings: 5, sides: 14 }), laced(s, { rings: 3, sides: 6 })];
      for (const { position, normal, born, kind, from, index } of [near, far]) {
        for (const all of [position, normal, from, kind]) expect(all.every(Number.isFinite)).toBe(true);
        expect([position.length, normal.length, from.length, kind.length]).toEqual([3, 3, 3, 2].map((n) => n * born.length));
        expect(index.reduce((a, b) => Math.max(a, b), 0)).toBeLessThan(born.length);
      }
      expect(far.index.length).toBeLessThan(near.index.length / 2);
    }
    expect(laced(grown(reef([2])), { rings: 3, sides: 6 })).toEqual(laced(firsts[1]!, { rings: 3, sides: 6 }));
  });
});

test('where there is nothing to grow on, nothing grows', () => {
  const none = grown({ ...reef([1]), form: ['open', 5, ['ball', 0.5]] });
  expect([none.many, none.spines.length, laced(none, { rings: 3, sides: 6 }).index.length]).toEqual([0, 0, 0]);
});

test('the young look like their parent, a little changed, and stay within what a skeleton can be', () => {
  for (let id = 7; id < 60; id++) {
    const [parent, child] = [reef([(id % 6) + 1]), reef([(id % 6) + 1, id])];
    expect({ ...child, seed: 0 }).not.toEqual({ ...parent, seed: 0 });
    for (const [gene, [low, high]] of Object.entries(GENES) as [Gene, [number, number]][]) {
      expect(child[gene], gene).toBeGreaterThanOrEqual(low);
      expect(child[gene], gene).toBeLessThanOrEqual(high);
    }
  }
});
