// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, it, test } from 'vitest';
import { ROOTED } from '../src/rooted/first';
import { HABITS, type Rooted, child, descended } from '../src/rooted/genome';
import { bodyOf } from '../src/rooted/grow';

const check = (k: Rooted, name: string): void => {
  const { parts, index } = bodyOf(k);
  const p = parts.position;
  const heights = p.filter((_, i) => i % 3 === 1);
  expect(p.every(Number.isFinite), name).toBe(true);
  expect(index.length / 3).toBeGreaterThan(1000);
  expect(index.length / 3).toBeLessThan(260_000);
  expect(heights.reduce((a, b) => Math.min(a, b))).toBeGreaterThan(-0.9);
  expect(heights.reduce((a, b) => Math.max(a, b))).toBeGreaterThan(0.2);
};
describe('what stays in one place', () => {
  for (const [name, k] of Object.entries(ROOTED)) {
    it(`${name} grows, and so do its young`, () => {
      const range = HABITS[k.habit] as Record<string, readonly [number, number]>;
      for (const [gene, v] of Object.entries(k.genes)) {
        expect(v, gene).toBeGreaterThanOrEqual(range[gene]![0]);
        expect(v, gene).toBeLessThanOrEqual(range[gene]![1]);
      }
      check(k, name);
      for (let s = 1; s < 4; s++) check(child(k, s * 7), `${name} ${s}`);
      expect(child(k, 5)).toEqual(child(k, 5));
    }, 60_000);
  }
});

test('a line can go on for long, and is grown again from its seeds', () => {
  for (const [name, first] of Object.entries(ROOTED)) {
    const seeds = Array.from({ length: 60 }, (_, i) => 999_999_999 - i * 7919);
    const last = descended(first, seeds);
    expect(descended(descended(first, seeds.slice(0, 20)), seeds.slice(20))).toEqual(last);
    expect(last).not.toEqual(first);
    const range = HABITS[last.habit] as Record<string, readonly [number, number]>;
    for (const [gene, v] of Object.entries(last.genes)) expect(v >= range[gene]![0] && v <= range[gene]![1], `${name} ${gene}`).toBe(true);
    check(last, name);
  }
  expect(descended(ROOTED.kelp, [])).toBe(ROOTED.kelp);
}, 60_000);
