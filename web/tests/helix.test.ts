// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { helix } from '../src/helix';

const colours = ['#111111', '#222222', '#333333'];

describe('the double helix', () => {
  test.each([0, 1, 2.5, 6, 100])('is whole and drawn from back to front at turn %s', (turn) => {
    const bars = helix(turn, colours);
    expect(bars.map((b) => b.depth)).toEqual(bars.map((b) => b.depth).sort((a, b) => a - b));
    for (const v of bars.flatMap((b) => [b.from, b.to])) {
      expect(Math.abs(v[0])).toBeLessThanOrEqual(1);
      expect(v[1]).toBeGreaterThanOrEqual(0);
      expect(v[1]).toBeLessThanOrEqual(1);
    }
    expect(new Set(bars.map((b) => b.colour))).toEqual(new Set([...colours, '#7f9b63', '#ee6a4d']));
  });

  test('comes back to where it was after a full turn', () => {
    const [a, b] = [helix(0.3, colours), helix(0.3 + 2 * Math.PI, colours)];
    a.forEach((bar, i) => expect(bar.from[0]).toBeCloseTo(b[i]!.from[0], 6));
  });

  test('has colours of its own when there is no image yet', () => {
    expect(helix(0, []).every((b) => b.colour)).toBe(true);
  });
});
