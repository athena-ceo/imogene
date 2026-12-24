// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import data from '../../genome/imogene_genome/genes.json';
import { GENES, isSetting } from '../src/drawing/catalogue';
import { type Rhythm, moved } from '../src/drawing/motion';
import { type Tree, isCall, plan } from '../src/drawing/plan';
import { breed, read } from '../tools/genome.mjs';

const RHYTHMS = Object.keys(data.motion.rhythms) as Rhythm[];
const images: Tree[] = [0, 1, 2].flatMap((photos) => breed(60, 7 + photos, ['--photos', String(photos)]).map((i) => i.tree));

type Found = { value: number; least: number; most: number; fixed: boolean };
/** Every number given to a gene, with the range it may have. */
function numbers(t: Tree, found: Found[] = []): Found[] {
  if (!isCall(t)) return found;
  const [gene, ...args] = t;
  args.forEach((a, i) => {
    const takes = GENES[gene]?.takes[i];
    if (typeof a !== 'number' || takes === undefined) numbers(a, found);
    else if (isSetting(takes)) found.push({ value: a, least: takes.min, most: takes.max, fixed: !!(takes.seed || takes.whole) });
    else found.push({ value: a, least: -Infinity, most: Infinity, fixed: false });
  });
  return found;
}

describe.each(RHYTHMS)('an image that moves: %s', (rhythm) => {
  const at = (tree: Tree, seconds: number, reach = 1, pace = 0.5) => moved(tree, { rhythm, pace, reach }, seconds);

  test('sets off from the way it is written', () => {
    for (const tree of images) {
      const [was, now] = [numbers(tree), numbers(at(tree, 0))];
      now.forEach((n, i) => expect(n.value).toBeCloseTo(was[i]!.value, 5));
    }
  });

  test('keeps every setting within its range, and seeds and whole numbers as they are', () => {
    for (const tree of images) {
      const was = numbers(tree);
      for (let t = 0.3; t < 40; t += 3.7)
        numbers(at(tree, t)).forEach((n, i) => {
          if (n.fixed) return expect(n.value).toBe(was[i]!.value);
          expect(n.value).toBeGreaterThanOrEqual(n.least);
          expect(n.value).toBeLessThanOrEqual(n.most + 1e-6);
          const range = n.most === Infinity ? 1 : n.most - n.least;
          expect(Math.abs(n.value - was[i]!.value)).toBeLessThanOrEqual(0.1401 * range);
        });
    }
  });

  test('needs nothing new from the graphics card on the way', () => {
    const shape = (tree: Tree) => {
      const { passes, main } = plan(tree);
      const ops = (p: typeof main) => p.ops.map(({ code, place, args, constant }) => [code, place, args, !!constant]);
      return JSON.stringify([ops(main), passes.map((p) => ('program' in p ? [p.kind, ops(p.program)] : p.kind))]);
    };
    for (const tree of images) {
      const first = shape(at(tree, 0));
      for (let t = 0.4; t < 30; t += 5.3) expect(shape(at(tree, t))).toBe(first);
    }
  });

  test('goes further with more reach, and sooner with more pace', () => {
    const [tree] = read(['(image (form (cells 3 8)) (light (relief form 0.8 2)) (colour coral))']);
    const depth = (t: Tree) => numbers(t).find((n) => Math.abs(n.value - 0.8) < 0.6 && n.most !== Infinity && !n.fixed)!.value;
    const swing = (reach: number, pace: number) => Array.from({ length: 400 }, (_, i) => Math.abs(depth(at(tree!, i / 10, reach, pace)) - depth(tree!)));
    expect(Math.max(...swing(1, 0.5))).toBeGreaterThan(Math.max(...swing(0, 0.5)) * 2);
    const half = (pace: number) => swing(1, pace).findIndex((v, _, all) => v > Math.max(...all) / 2);
    expect(half(1)).toBeLessThan(half(0));
  });
});

test('the rhythms go together or each their own way', () => {
  const tree: Tree = ['free', ['grey', ['add', ['mul', 0.3, 0.8], ['mul', 0.4, 0.6]]]];
  const shares = (rhythm: Rhythm) => {
    const was = numbers(tree);
    return numbers(moved(tree, { rhythm, pace: 0.5, reach: 1 }, 1.3)).map((n, i) => Math.abs(n.value - was[i]!.value).toFixed(4));
  };
  expect(new Set(shares('breathe')).size).toBe(1);
  expect(new Set(shares('beat')).size).toBe(1);
  expect(new Set(shares('wander')).size).toBeGreaterThan(2);
});
