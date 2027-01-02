// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, it, test } from 'vitest';
import { nameOf } from '../src/rooted/called';
import { ROOTED } from '../src/rooted/first';
import { HABITS, type Rooted, child } from '../src/rooted/genome';
import { bodyOf } from '../src/rooted/grow';
import type { Plant } from '../src/flora/genome';
import { type Birth, PATCHES, type PatchName, bredIn, descended, kindsOf, lineage, mates, patchOf } from '../src/rooted/patches';
import { LANGUAGES } from '../src/words';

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
    const last = descended(PATCHES.seabed, name, seeds) as Rooted;
    expect(seeds.slice(20).reduce(child, descended(PATCHES.seabed, name, seeds.slice(0, 20)) as Rooted)).toEqual(last);
    expect(last).not.toEqual(first);
    const range = HABITS[last.habit] as Record<string, readonly [number, number]>;
    for (const [gene, v] of Object.entries(last.genes)) expect(v >= range[gene]![0] && v <= range[gene]![1], `${name} ${gene}`).toBe(true);
    check(last, name);
  }
  expect(descended(PATCHES.seabed, 'kelp', [])).toBe(ROOTED.kelp);
}, 60_000);

test('every kind is in one place only, and a line with crosses in it is grown again from its births', () => {
  const all = (Object.keys(PATCHES) as PatchName[]).flatMap(kindsOf);
  expect(new Set(all).size).toBe(all.length);
  for (const k of all) expect(Object.hasOwn(PATCHES[patchOf(k)!].first, k)).toBe(true);
  expect([patchOf('nothing'), patchOf(null), patchOf('toString')]).toEqual([null, null, null]);
  const { meadow } = PATCHES;
  const candle = descended(meadow, 'candle', [4, 9]) as Plant;
  const births: Birth[] = [7, { seed: 8, mate: { kind: 'candle', ...candle } }, 999_999_999];
  const last = descended(meadow, 'palm', births);
  // as it comes back from the server
  expect(descended(meadow, 'palm', JSON.parse(JSON.stringify(births)))).toEqual(last);
  expect(last).not.toEqual(descended(meadow, 'palm', [7, 8, 999_999_999]));
  expect(lineage('palm', births)).toBe('palm 7 candle.9.8 999999999');
  expect(mates(births)).toEqual(['candle']);
  // only what was bred goes to the island
  expect(bredIn('meadow', { palm: births, lily: [], kelp: [3] })).toEqual([{ name: lineage('palm', births), genes: last }]);
});

test('a plant is called after its kind and the last other kind it was crossed with', () => {
  const genes = PATCHES.meadow.first as unknown as Record<string, Plant>;
  const with_ = (kind: string): Birth => ({ seed: 1, mate: { kind, ...genes[kind], seed: 1 } }) as unknown as Birth;
  const called = (births: Birth[]): string => nameOf('palm', births, 'meadow', LANGUAGES.en);
  expect(called([])).toBe('Palm');
  expect(called([3, with_('candle'), 4])).toBe('Palm × candle cactus');
  expect(called([with_('candle'), with_('palm')])).toBe('Palm × candle cactus');
  expect(called([with_('palm')])).toBe('Palm');
});
