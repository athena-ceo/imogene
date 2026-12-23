// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { type Kin, type Spot, ancestry, around, between, descent } from '../src/arrange';
import type { Look } from '../src/drawing/checks';
import { branches, changed, pretty, words } from '../src/formula';
import { membrane, outline } from '../src/membrane';
import { POOL, choose, fill } from '../src/studio';
import { LANGUAGES } from '../src/words';
import examples from '../src/screens/family.json';
import { breed, mistakes, read } from '../tools/genome.mjs';

const FIELDS = [
  { width: 1440, height: 800, shape: 1.6 },
  { width: 1000, height: 800, shape: 0.6 },
  { width: 390, height: 700, shape: 1 },
  { width: 390, height: 700, shape: 1.8 },
];

/** A family `deep` generations back; every image has two parents, and a brood of twelve around it. */
function family(deep: number, wide = 3): Kin {
  const parents = (id: string): string[] => {
    const [d, n] = id.split('.').map(Number) as [number, number];
    return d < deep ? [...new Set([n % wide, (n + 1) % wide])].map((k) => `${d + 1}.${k}`) : [];
  };
  return { parents, children: () => ['c1', 'c2', 'c3'], brood: (id) => (id === '0.0' ? Array.from({ length: 12 }, (_, i) => (i === 4 ? id : `b${i}`)) : [id]) };
}

const inside = (s: Spot, f: { width: number; height: number }): boolean =>
  s.x - s.w / 2 >= -1 && s.x + s.w / 2 <= f.width + 1 && s.y - s.h / 2 >= -1 && s.y + s.h / 2 <= f.height + 1;

describe.each(FIELDS)('the arrangements in %o', (f) => {
  test('the image stands in the middle, larger than any relative', () => {
    const spots = around('0.0', family(1), f);
    const main = spots.get('0.0')!;
    expect(inside(main, f)).toBe(true);
    for (const [id, s] of spots) {
      if (id === '0.0') continue;
      expect(s.w * s.h).toBeLessThan(main.w * main.h);
      if (!id.startsWith('b')) expect(inside(s, f)).toBe(true); // the brood runs off the sides
    }
  });

  test.each([1, 3, 8, 20])('a family tree of %s generations fits, and nobody covers a sibling', (deep) => {
    const kin = family(deep, 5);
    const spots = descent('0.0', kin, f);
    for (const s of spots.values()) expect(inside(s, f)).toBe(true);
    for (const row of ancestry('0.0', kin).slice(1)) {
      const line = row.map((id) => spots.get(id)!).sort((a, b) => a.x - b.x);
      line.slice(1).forEach((s, i) => expect(s.x - line[i]!.x).toBeGreaterThanOrEqual((s.w + line[i]!.w) / 2 - 0.5));
    }
  });

  test('halfway between two arrangements lies halfway', () => {
    const [a, b] = [around('0.0', family(1), f), descent('0.0', family(1), f)];
    const [p, q, m] = [a.get('0.0')!, b.get('0.0')!, between(a, b, 0.5).get('0.0')!];
    expect(m.y).toBeCloseTo((p.y + q.y) / 2);
    expect(between(a, b, 0).get('b3')!.seen).toBe(1);
    expect(between(a, b, 1).get('b3')!.seen).toBe(0);
  });
});

test('an ancestor reached by two ways is shown once, in the farther row', () => {
  const parents: Record<string, string[]> = { a: ['b', 'c'], b: ['c'] };
  const kin: Kin = { parents: (id) => parents[id] ?? [], children: () => [], brood: (id) => [id] };
  expect(ancestry('a', kin)).toEqual([['a'], ['b'], ['c']]);
});

describe('a formula laid out', () => {
  const formulas = breed(20, 7).map((i) => i.text);
  test.each([24, 40, 80])('says the same thing in %s columns', (width) => {
    for (const f of formulas) {
      const text = pretty(f, width);
      expect(text.replace(/\s+/g, ' ')).toBe(f);
      expect(words(text).map((w) => w.text).join('')).toBe(text);
      // only a word that is itself too long goes past the edge
      for (const line of text.split('\n')) if (line.length > width) expect(line.trim().replace(/\)+$/, '')).not.toContain(' ');
    }
  });
});

test('what differs between two formulas is found, and nothing else', () => {
  const marked = (a: string, b: string): string => {
    const [from, to] = changed(a, b);
    return words(a).filter((w) => w.kind !== 'space').slice(from, to).map((w) => w.text).join(' ');
  };
  expect(marked('(a (b 1 2) gold)', '(a (b 1 2) gold)')).toBe('');
  expect(marked('(a (b 1 3) gold)', '(a (b 1 2) gold)')).toBe('3');
  expect(marked('(a (relief x 0.5 1) gold)', '(a (ink x 4) gold)')).toBe('relief x 0.5 1');
  expect(marked('(a 1 1 1)', '(a 1 1)')).toBe('1');
});

test('a formula is drawn as the tree it is', () => {
  const all = branches('(a (b 1 2) gold)');
  expect(all.map((b) => [b.name, b.x, b.y, b.from?.name])).toEqual([['a', 1.25, 0, undefined], ['b', 0.5, 1, 'a'], ['1', 0, 2, 'b'], ['2', 1, 2, 'b'], ['gold', 2, 1, 'a']]);
  // every word of a formula has its place, and no two the same
  for (const { text } of breed(10, 3)) {
    const drawn = branches(text);
    expect(drawn.map((b) => b.name)).toEqual(words(text).filter((w) => !['space', 'bracket'].includes(w.kind)).map((w) => w.text));
    expect(new Set(drawn.map((b) => `${b.x} ${b.y}`)).size).toBe(drawn.length);
  }
});

test('the images of the guide are those the genetic engine reads in their formulas', () => {
  const all = Object.values(examples);
  expect(read(all.map((i) => i.text))).toEqual(all.map((i) => i.tree));
});

test.each(['en', 'fr'] as const)('the guide in %s names buttons as they are written', (language) => {
  const { guide, ...rest } = LANGUAGES[language];
  const written = JSON.stringify(rest);
  const named = Object.values(guide.steps).flatMap(([, text]) => text!.split('*').filter((_, i) => i % 2));
  expect(named).toHaveLength(5);
  for (const name of named) expect(written).toContain(`"${name}"`);
});

test('membranes are the same for one name, differ between names, and flatten into a rectangle', () => {
  expect(membrane('a')).toEqual(membrane('a'));
  expect(membrane('a')).not.toEqual(membrane('b'));
  expect(outline(membrane('a'), 0)).toBe('0.0% 0.0% 0.0% 0.0%/0.0% 0.0% 0.0% 0.0%');
});

describe('choosing what is shown', () => {
  const look = (seed: number, more: Partial<Look> = {}): Look => ({
    contrast: 0.3, busy: 0.05, detail: 0.05, light: 0.5,
    ...more,
    print: Float32Array.from({ length: 192 }, (_, i) => (Math.sin(seed * 12.9 + i * 78.2) + 1) / 2),
  });
  const looks = (n: number): Look[] => Array.from({ length: n }, (_, i) => look(i + 1));

  test('twelve are shown, and every other one has a reason', () => {
    const { shown, aside } = choose([look(100, { light: 0.01 }), ...looks(20)]);
    expect(shown).toHaveLength(POOL);
    expect(aside[0]).toBe('dark');
    expect([...shown, ...Object.keys(aside).map(Number)].sort((a, b) => a - b)).toEqual(Array.from({ length: 21 }, (_, i) => i));
  });

  test('a check switched off sets nothing aside', () => {
    expect(choose([look(1, { light: 0.01 })], ['dark']).shown).toEqual([0]);
  });

  test('an image that lost its photo is set aside, unless nearly all have', () => {
    const { aside } = choose([look(100, { photo: 0.3 }), ...looks(6).map((l) => ({ ...l, photo: 0.9 }))]);
    expect(aside).toEqual({ 0: 'lost' });
    expect(choose(looks(12).map((l) => ({ ...l, photo: 0.3 }))).shown).toHaveLength(12);
  });

  test('a pool too small is filled with the nearest, each once', () => {
    const { shown, aside } = fill(choose([...looks(5), ...Array.from({ length: 10 }, (_, i) => look(50 + i, { light: 0.01 }))]));
    expect(shown).toHaveLength(POOL);
    expect(new Set(shown).size).toBe(POOL);
    expect(Object.keys(aside)).toHaveLength(3);
  });
});

test('both languages have a sentence for the same refusals', () => {
  expect(Object.keys(LANGUAGES.fr.errors)).toEqual(Object.keys(LANGUAGES.en.errors));
  expect(Object.keys(LANGUAGES.fr.mistakes).sort()).toEqual(mistakes().sort());
  expect(Object.keys(LANGUAGES.fr.characters)).toEqual(Object.keys(LANGUAGES.en.characters));
});
