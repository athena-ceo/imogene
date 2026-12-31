// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import type { Look } from '../src/drawing/checks';
import { above, menagerie, pond, read, write } from '../src/place';
import { FLAT, best, float, grouped } from '../src/pond';
import { SORTS } from '../src/symbionts';

/** A look whose print is one value everywhere, so that two of them are as far apart as their values. */
const look = (print: number, more: Partial<Look> = {}): Look => ({ light: 0.5, contrast: 0.2, busy: 0.05, detail: 0.05, colours: 0, symmetry: 0, print: new Float32Array(192).fill(print), ...more });
const popular = (l: Look) => ({ popular: true, look: l });
const other = (l: Look) => ({ popular: false, look: l });

describe('what drops into the pond', () => {
  test('the popular ones come first, in their order, and there is only so much room', () => {
    expect(best([other(look(0.9)), popular(look(0.1)), popular(look(0.4)), popular(look(0.7))], [], 2)).toEqual([1, 2]);
  });

  test('then what is least like the others', () => {
    expect(best([other(look(0.3)), other(look(0.9)), popular(look(0.1))], [look(0.2)], 2)).toEqual([1]);
    expect(best([other(look(0.5)), other(look(0.9))], [look(0.2)], 1)).toEqual([1]);
  });

  test('nothing that is dull, too much like another, or not rich enough to interest anyone', () => {
    const [flat, twin, plain] = [popular(look(0.9, { contrast: 0.01 })), popular(look(0.22)), other(look(0.8, { detail: 0.011 }))];
    expect(best([flat, twin, plain], [look(0.2)], 6)).toEqual([]);
    expect(best([], [], 6)).toEqual([]);
    expect(best([popular(look(0.8, { detail: 0.011 }))], [], 6)).toEqual([0]); // it has proved itself
  });
});

describe.each([[970, 640], [350, 430], [350, 500], [700, 500]])('a pond of %s by %s', (width, height) => {
  test.each([1, 2, 3, 7, 18, 30])('has room for %s', (n) => {
    const living = Array.from({ length: n }, (_, i) => (i * 7) % 24);
    const spots = float(living, width, height);
    expect(float(living, width, height)).toEqual(spots);
    spots.forEach((a, i) => {
      expect(Math.abs(a.x - width / 2) + a.d / 2).toBeLessThanOrEqual(width / 2);
      expect(Math.abs(a.y - height / 2) + (a.d * FLAT) / 2).toBeLessThanOrEqual(height / 2);
      expect(a.d).toBeGreaterThan(n > 18 ? 24 : 32); // a finger finds it
      for (const b of spots.slice(0, i)) expect(Math.hypot(a.x - b.x, (a.y - b.y) / FLAT)).toBeGreaterThan(((a.d + b.d) / 2) * 0.97);
    });
    // more images, larger
    const [least, most] = [living.indexOf(Math.min(...living)), living.indexOf(Math.max(...living))];
    if (least !== most) expect(spots[most]!.d).toBeGreaterThan(spots[least]!.d);
  });
});

describe.each([[970, 640], [350, 430]])('a full pond of %s by %s', (width, height) => {
  test('keeps each sort together, apart from the others, and all of them in it', () => {
    const sorts = Array.from({ length: 54 }, (_, i) => SORTS[i % 3]!);
    const { spots, names } = grouped(sorts, width, height);
    spots.forEach((a, i) => {
      expect(Math.hypot((a.x - width / 2) / (width / 2), (a.y - height / 2) / (height / 2))).toBeLessThan(1);
      for (const [j, b] of spots.entries()) if (sorts[i] !== sorts[j]) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.d * 0.9);
    });
    for (const s of SORTS) expect(names[s]!.y).toBeGreaterThan(Math.max(...spots.filter((_, i) => sorts[i] === s).map((p) => p.y)));
    expect(Object.keys(grouped(['shape'], width, height).names)).toEqual(['shape']);
  });
});

test('the pond and what is open in it have addresses', () => {
  for (const p of [pond(), pond('a1'), menagerie(null, { of: ['Pip'], seed: 4, takes: ['a1', 'b2'] }), menagerie(null, { of: ['Pip'], seed: 4 })]) {
    const [path, search] = write(p).split('?');
    expect(read(path!, search)).toEqual(p);
  }
  expect(above(pond('a1'))).toEqual(pond());
  expect(above(pond())).toBeNull();
});
