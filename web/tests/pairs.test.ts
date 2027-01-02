// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { expect, test } from 'vitest';
import { pairs } from '../src/creatures/pairs';
import { MOST_PARENTS } from '../src/place';

test('one or two are the parents of all the young', () => {
  expect(pairs(1, 3)).toEqual([[0], [0], [0]]);
  expect(pairs(2, 3)).toEqual([[0, 1], [0, 1], [0, 1]]);
});

test('of more, each young one has two parents, and nobody who was chosen is left out', () => {
  for (let n = 3; n <= MOST_PARENTS; n++) {
    const all = pairs(n, 6);
    expect(all).toHaveLength(6);
    for (const [a, b, ...more] of all) expect(more.length === 0 && a !== b && Math.max(a!, b!) < n, String(n)).toBe(true);
    expect(new Set(all.flat()).size, String(n)).toBe(n);
    const met = new Set(all.map((p) => p.toSorted().join()));
    expect(met.size, String(n)).toBe(Math.min(6, (n * (n - 1)) / 2));
  }
});
