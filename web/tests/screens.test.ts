// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { type Kin, type Spot, type Spots, alone, ancestry, descent, flower, head, kinOf, neighbour, petalsOf } from '../src/arrange';
import { type Look, measure } from '../src/drawing/checks';
import { type Criterion, MEASURES, colours } from '../src/drawing/wishes';
import { branches, changed, pretty, words } from '../src/formula';
import { membrane, outline } from '../src/membrane';
import { type Place, above, album, descent as origin, island, menagerie, portrait, read as readPlace, rooted, walking, write } from '../src/place';
import { POOL, choose, fill } from '../src/studio';
import { LANGUAGES } from '../src/words';
import examples from '../src/screens/family.json';
import { breed, mistakes, read } from '../tools/genome.mjs';

const FIELDS = [
  { width: 1440, height: 800, shape: 1.6 },
  { width: 1000, height: 800, shape: 0.6 },
  { width: 390, height: 700, shape: 1 },
  { width: 390, height: 500, shape: 1.3 },
  { width: 390, height: 700, shape: 1.8 },
  { width: 812, height: 260, shape: 1.3 },
  { width: 812, height: 260, shape: 0.66 },
];

/** A family `deep` generations back, where every image has two parents. */
function family(deep: number, wide = 3): Kin {
  const parents = (id: string): string[] => {
    const [d, n] = id.split('.').map(Number) as [number, number];
    return d < deep ? [...new Set([n % wide, (n + 1) % wide])].map((k) => `${d + 1}.${k}`) : [];
  };
  return { parents };
}
const brood = (n: number): string[] => Array.from({ length: n }, (_, i) => `b${i}`);
/** Nobody lies on anybody by more than a sliver, as the ellipses that images are. */
const apart = (spots: Spots, shape: number, sliver: number): void => {
  const all = [...spots.values()];
  all.forEach((a, i) => {
    for (const b of all.slice(0, i)) expect(Math.hypot((a.x - b.x) / shape, a.y - b.y)).toBeGreaterThan((a.h + b.h) / 2 - sliver);
  });
};

const inside = (s: Spot, f: { width: number; height: number }): boolean =>
  s.x - s.w / 2 >= -1 && s.x + s.w / 2 <= f.width + 1 && s.y - s.h / 2 >= -1 && s.y + s.h / 2 <= f.height + 1;

describe.each(FIELDS)('the arrangements in %o', (f) => {
  test.each([1, 2, 7, 12, 20])('%s images are together, all of them seen, and nobody lies on anybody', (n) => {
    const spots = head(brood(n), f);
    expect([...spots.keys()]).toEqual(brood(n));
    for (const s of spots.values()) expect(inside(s, f)).toBe(true);
    apart(spots, f.shape, 6);
  });

  test.each([6, 19, 40])('a whole collection of %s is seen at once, nobody much smaller than another or on top of it', (n) => {
    const spots = head(brood(n), { ...f, even: true });
    for (const s of spots.values()) expect(inside(s, f)).toBe(true);
    apart(spots, f.shape, 6);
    const sizes = [...spots.values()].map((s) => s.w);
    expect(Math.min(...sizes)).toBeGreaterThan(Math.max(...sizes) * 0.45);
  });

  test.each([1, 2, 7, 12, 20])('a flower of %s has the image in the middle, larger than its petals, which are all seen', (n) => {
    const ids = brood(n);
    const spots = flower('b0', petalsOf(ids, 'b0', f), 0, f);
    const heart = spots.get('b0')!;
    expect([...spots.keys()].sort()).toEqual([...ids].sort());
    expect(heart.x).toBeCloseTo(f.width / 2);
    expect(heart.y).toBeCloseTo(f.height / 2);
    for (const [id, s] of spots) {
      expect(inside(s, f)).toBe(true);
      if (id === 'b0') continue;
      expect(s.w).toBeLessThan(heart.w);
      expect(s.z).toBeLessThan(heart.z);
    }
  });

  test('a flower that turns once is as it was, and halfway it is not', () => {
    const at = (turn: number): Spots => flower('b0', brood(12).slice(1), turn, f);
    for (const [id, s] of at(1)) expect([s.x, s.y].map(Math.round)).toEqual([at(0).get(id)!.x, at(0).get(id)!.y].map(Math.round));
    expect(at(0.5).get('b1')).not.toEqual(at(0).get('b1'));
    expect(at(-0.5).size).toBe(12);
  });

  test.each([1.3, 1.6, 1, 0.46])('an image alone in the shape %s is seen whole, as large as it can be, and its petals are not', (as) => {
    const spots = alone('b0', brood(12).slice(1), 0.2, f, as);
    const { w, h } = spots.get('b0')!;
    expect(w / h).toBeCloseTo(as);
    expect(inside(spots.get('b0')!, f)).toBe(true);
    expect(Math.min(f.width - w, f.height - h)).toBeLessThan(30);
    for (const [id, s] of spots) if (id !== 'b0') expect(s.x + s.w / 2 < 0 || s.x - s.w / 2 > f.width || s.y + s.h / 2 < 0 || s.y - s.h / 2 > f.height).toBe(true);
  });

  test('the arrows lead from the heart to a petal on their side, whichever there is', () => {
    const spots = flower('b0', brood(12).slice(1), 0, f);
    const heart = spots.get('b0')!;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const to = spots.get(neighbour(spots, 'b0', [x, y])!)!;
      expect((to.x - heart.x) * x + (to.y - heart.y) * y).toBeGreaterThan(0);
    }
    expect(neighbour(new Map([['b0', heart]]), 'b0', [1, 0])).toBeUndefined();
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
});

test('an ancestor reached by two ways is shown once, in the farther row', () => {
  const kin = kinOf([{ id: 'a', parents: ['b', 'c'] }, { id: 'b', parents: ['c', 'one that is not known'] }, { id: 'c', parents: [] }]);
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
  const named = Object.values(guide.steps).flatMap((part) => Object.values(part) as string[][]).flatMap(([, ...texts]) => texts.flatMap((text) => text.split('*').filter((_, i) => i % 2)));
  expect(named).toHaveLength(69);
  for (const name of named) expect(written).toContain(`"${name}"`);
});

test('membranes are the same for one name, differ between names, and flatten into a rectangle', () => {
  expect(membrane('a')).toEqual(membrane('a'));
  expect(membrane('a')).not.toEqual(membrane('b'));
  expect(outline(membrane('a'), 0)).toBe('0.0% 0.0% 0.0% 0.0%/0.0% 0.0% 0.0% 0.0%');
});

describe('choosing what is shown', () => {
  const look = (seed: number, more: Partial<Look> = {}): Look => ({
    contrast: 0.3, busy: 0.05, detail: 0.05, light: 0.5, colours: 2, symmetry: 0.1,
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

  const calm: Criterion = { name: 'Calm', lacking: 'Not calm', measure: 'calm', always: false };
  const cold: Criterion = { name: 'Cold', lacking: 'Warm', measure: null, always: false };
  // of twenty, those with an even place are calm; a few are nearly alike, and that is another matter
  const mixed = looks(20).map((l, i) => ({ ...l, busy: i % 2 ? 0.1 : 0.02 }));

  test('what is preferred comes first, but for the stranger, and what gave way says why', () => {
    const { shown, aside } = choose(mixed, ['twin'], [], [calm]);
    expect(shown).toHaveLength(POOL);
    expect(shown.filter((i) => i % 2 === 0)).toHaveLength(10);
    expect(Object.values(aside)).toEqual(Array(8).fill('not:Not calm'));
  });

  test('what is always wanted sets everything else aside', () => {
    const { shown, aside } = choose(mixed, ['twin'], [], [{ ...calm, always: true }]);
    expect(shown).toEqual([0, 2, 4, 6, 8, 10, 12, 14, 16, 18]);
    expect(new Set(Object.values(aside))).toEqual(new Set(['not:Not calm']));
    // and a pool too small is filled with these before anything dull
    const filled = fill(choose([look(99, { light: 0.01 }), ...mixed], [], [], [{ ...calm, always: true }]));
    expect(filled.shown).toHaveLength(POOL);
    expect(filled.aside[0]).toBe('dark');
  });

  test('marks count as measures do, and an image without any is not held against', () => {
    const marks = Object.fromEntries(Array.from({ length: 19 }, (_, i) => [i, { Cold: i < 5 ? 0.2 : 0.9 }]));
    const { shown, aside } = choose(looks(20), [], [], [{ ...cold, always: true }], marks);
    expect(Object.entries(aside).filter(([, why]) => why === 'not:Warm').map(([i]) => Number(i))).toEqual([0, 1, 2, 3, 4]);
    expect([...shown, ...Object.keys(aside).map(Number)]).toContain(19);
    expect(choose(looks(20), [], [], [{ ...cold, always: true }]).shown).toHaveLength(POOL);
  });

  test('a pool too small is filled with the nearest, each once', () => {
    const { shown, aside } = fill(choose([...looks(5), ...Array.from({ length: 10 }, (_, i) => look(50 + i, { light: 0.01 }))]));
    expect(shown).toHaveLength(POOL);
    expect(new Set(shown).size).toBe(POOL);
    expect(Object.keys(aside)).toHaveLength(3);
  });
});

describe('measuring what is looked for', () => {
  const [W, H] = [48, 36];
  const image = (paint: (x: number, y: number) => [number, number, number]): Look =>
    measure(Uint8Array.from({ length: W * H * 4 }, (_, i) => (i % 4 === 3 ? 255 : paint((i >> 2) % W, Math.floor((i >> 2) / W))[i % 4]!)), W, H);
  const met = (l: Look): string[] => Object.entries(MEASURES).filter(([, m]) => m(l) >= 0.5).map(([name]) => name);

  test('one dark colour, a loud patchwork, and a mirror', () => {
    expect(met(image((x) => [20, 40 + x, 90 + x]))).toEqual(expect.arrayContaining(['calm', 'few colours', 'dark']));
    const rainbow: [number, number, number][] = [[255, 0, 0], [0, 200, 0], [0, 0, 255], [255, 230, 0], [240, 240, 240], [255, 0, 255]];
    const loud = met(image((x, y) => rainbow[(x * 7 + y * 11 + ((x * y) % 5)) % 6]!));
    expect(loud).toEqual(expect.arrayContaining(['lively', 'many colours', 'not symmetrical']));
    expect(met(image((x, y) => (Math.abs(x - 23.5) + y < 26 ? [250, 240, 220] : [200, 210, 220])))).toEqual(expect.arrayContaining(['symmetrical', 'light']));
  });

  test('shades of one colour are one, and two colours are few', () => {
    expect(colours(new Uint8Array(400).map((_, i) => [i / 2, i / 5, 0, 255][i % 4]!))).toBeLessThan(1.5);
    expect(met(image((x) => (x < 24 ? [120, 60, 20] : [20, 40, 160])))).toContain('few colours');
  });

  test('the server knows the same measures', () => {
    const server = readFileSync('../server/app/criteria.py', 'utf8').match(/^Measure = Literal\[(.*)\]$/m)![1]!;
    expect(server.split(', ').map((m) => m.slice(1, -1))).toEqual(Object.keys(MEASURES));
  });
});

test('both languages have a sentence for the same refusals', () => {
  expect(Object.keys(LANGUAGES.fr.errors)).toEqual(Object.keys(LANGUAGES.en.errors));
  expect(Object.keys(LANGUAGES.fr.mistakes).sort()).toEqual(mistakes().sort());
  expect(Object.keys(LANGUAGES.fr.characters)).toEqual(Object.keys(LANGUAGES.en.characters));
});

describe('the address of the island', () => {
  test.each<Place>([island(), island({}, true), island({ image: 'a1' }), island({ place: 'sky' }, true), island({ reshape: 'nothing' }), island({ reshape: { seed: 0 } }), island({ reshape: { from: 'a1' } }), { screen: 'garden', kept: false }, { screen: 'garden', kept: true }])('leads back to %o', (p) => {
    const [path, search] = write(p).split('?');
    expect(readPlace(path!, search)).toEqual(p);
  });
});

describe('the address of the menagerie, of a portrait and of the album', () => {
  test.each<Place>([menagerie(), menagerie('Pip'), rooted('kelp'), rooted('kelp', 0), rooted('palm', 3, ['candle', 'fern']), walking(menagerie('Pip')), walking(rooted('palm')), { ...rooted('palm', 3, ['candle', '12']), creature: '4' }, { ...menagerie(), wear: 'a-b' }, { screen: 'start' }, { screen: 'start', from: 'photo' }, { screen: 'start', from: 'words' }, { screen: 'people' }, { screen: 'people', activity: true }, { screen: 'people', of: 'a-b' }, menagerie(null, { of: ['Pip'], seed: 0 }), menagerie(null, { words: 'a-b' }), menagerie('a-b.3', { words: 'a-b' }), menagerie('7.3', { of: ['Pip', 'a-b'], seed: 7 }), origin('Pip'), origin('a-b'), portrait('Pip'), portrait('a-b', 'Pip'), album(), album('a-b')])('leads back to %o', (p) => {
    const [path, search] = write(p).split('?');
    expect(readPlace(path!, search)).toEqual(p);
  });
});

describe('where a page leads that is opened by its address alone', () => {
  const pool = { screen: 'pool', evolution: 'e', generation: 'g', image: 'i' } as const;
  const all = { ...pool, image: null };
  test.each<[Place, Place | null]>([
    [{ ...pool, tree: true }, pool],
    [{ ...pool, large: true }, pool],
    [pool, all],
    [{ ...all, aside: true }, all],
    [all, null],
    [{ screen: 'genes', gene: 'veins' }, { screen: 'genes', gene: null }],
    [{ screen: 'genes', gene: null }, null],
    [origin('Pip'), menagerie('Pip')],
    [menagerie(null, { of: ['Pip'], seed: 0 }), menagerie()],
    [rooted('kelp', 0), rooted('kelp')],
    [walking(menagerie('Pip')), menagerie('Pip')],
    [walking(rooted('palm')), rooted('palm')],
    [rooted('palm', 3, ['candle', 'fern']), rooted('palm')],
    [menagerie(), null],
    [island(), null],
  ])('%o', (p, up) => {
    expect(above(p)).toEqual(up);
    const [path, search] = write(p).split('?');
    expect(readPlace(path!, search)).toEqual(p); // and it is found again by its address
  });
});
