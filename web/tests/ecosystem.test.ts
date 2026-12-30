// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, test } from 'vitest';
import { type Lead, census, reason } from '../src/ecosystem/census';
import { ashore, WIDE } from '../src/ecosystem/country';
import { type Animal, Ecosystem, type Landing } from '../src/ecosystem/ecosystem';
import { alike, COUNT, G, type Gene, unlike, young } from '../src/ecosystem/genes';
import { LAWS, type Laws } from '../src/ecosystem/laws';
import { chance } from '../src/world/land';
import { coming, country, like, middle, three } from './somewhere';

const live = (e: Ecosystem, steps: number): Ecosystem => {
  for (let k = 0; k < steps; k++) e.step();
  return e;
};
const lived = (seed: number, steps: number, laws: Partial<Laws> = {}, landings: Landing[] = three()): Ecosystem => live(new Ecosystem(seed, country, landings, laws), steps);
const trace = (e: Ecosystem): string => JSON.stringify([e.tick, e.kills, e.births, e.animals.map((a) => [a.id, a.x, a.y, a.store, a.kind, a.line, ...a.genes]), e.ground.total()]);

describe('a history', () => {
  test('is the same for the same seed and the same landings, and another for another seed', () => {
    expect(trace(lived(3, 1800))).toBe(trace(lived(3, 1800)));
    expect(trace(lived(3, 1800))).not.toBe(trace(lived(4, 1800)));
  });

  test('is the same whether those who come were known from the start or only as they came', () => {
    const [known, told] = [three(), three().slice(0, 2)];
    const e = lived(3, 1499, {}, told);
    told.push(known[2]!);
    expect(trace(live(e, 500))).toBe(trace(lived(3, 1999, {}, known)));
  });

  test('is written in exact arithmetic only, so that every browser lives the same one', () => {
    const sources = import.meta.glob(['../src/ecosystem/*.ts', '!../src/ecosystem/*.worker.ts', '../src/thought.ts', '../src/creatures/rules.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
    expect(Object.keys(sources).length).toBeGreaterThan(6);
    for (const [file, text] of Object.entries(sources)) {
      const code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
      expect(code.match(/Math\.(?!floor|ceil|round|sqrt|min|max|abs|imul|fround)\w+|\*\*|Date|performance|document|window/g), file).toBeNull();
    }
  });
});

test.each([['usual', {}], ['without hunting', { hunting: false }], ['rich', { rich: 2.5 }]] as [string, Partial<Laws>][])('matter is never made nor lost, but for what those who come are made of: %s', (_, laws) => {
  const e = new Ecosystem(7, country, three(), laws);
  for (const until of [1499, 2400]) {
    e.step();
    const before = e.total();
    while (e.tick < until) e.step();
    // numbers are rounded now and then, by less than one part in ten million
    expect(Math.abs(e.total() / before - 1)).toBeLessThan(1e-6);
  }
  expect(e.births).toBeGreaterThan(30);
});

test('everyone stays on dry land, within what an animal can be, and nothing goes below zero', () => {
  const e = new Ecosystem(5, country, three());
  for (let k = 0; k < 15; k++) {
    live(e, 150);
    for (const a of e.animals) {
      expect(e.ground.dry(a.x, a.y)).toBe(true);
      expect(a.genes.every((v) => v >= 0 && v <= 1)).toBe(true);
      expect(a.store).toBeGreaterThan(0);
      expect(a.store).toBeLessThanOrEqual(LAWS.full * a.mass + 1);
    }
    for (const field of [e.ground.soil, e.ground.plant, e.ground.remains]) expect(field.every((v) => v >= 0)).toBe(true);
  }
});

describe('families', () => {
  test('nobody lives on an island where nobody came, and its plants grow', () => {
    const e = new Ecosystem(4, country);
    const bare = e.ground.greenery();
    expect(live(e, 800).animals).toHaveLength(0);
    expect(e.ground.greenery()).toBeGreaterThan(bare);
  });

  test('whoever comes begins a line, and every descendant is of it, in a kind like itself that descends from the first', () => {
    const e = lived(2, 6000);
    expect(new Set(e.animals.map((a) => a.line)).size).toBeGreaterThan(1);
    for (const a of e.animals) {
      const own = e.kinds.get(a.kind)!;
      expect(own.line).toBe(a.line);
      expect(alike(own.first, a.genes)).toBe(true);
      let first = own;
      while (first.of) first = e.kinds.get(first.of)!;
      expect(first.line).toBe(a.line);
    }
    expect([...e.kinds.values()].some((k) => k.of)).toBe(true);
  });

  test('they come ashore on ground that suits them, near where people land', () => {
    const beach = { x: middle.x, y: middle.y + 40 };
    for (const [taste, from] of [[0.12, beach], [0.5, middle], [0.88, middle]] as const) {
      const { x, y } = ashore(country, like({ taste }), from);
      const k = Math.floor(y) * WIDE + Math.floor(x);
      expect(country.land[k]).toBe(1);
      expect(Math.abs(country.hue[k]! - taste)).toBeLessThan(0.2);
      expect(Math.hypot(x - from.x, y - from.y)).toBeLessThan(30);
    }
  });

  test('two families that eat the plants of different grounds share the island: each lives on its own', () => {
    // one island alone may go another way, so three are looked at together
    const apart = [1, 2, 3].map((seed) => {
      const e = lived(seed, 5000, {}, [coming(1, 1, { taste: 0.5 }), coming(2, 1, { taste: 0.14 })]);
      const ground = (line: number): number => {
        const its = e.animals.filter((a) => a.line === line).map((a) => country.hue[Math.floor(a.y) * WIDE + Math.floor(a.x)]!);
        expect(its.length).toBeGreaterThan(20);
        return its.reduce((x, y) => x + y) / its.length;
      };
      return ground(1) - ground(2);
    });
    expect(apart.reduce((x, y) => x + y) / 3).toBeGreaterThan(0.1);
  });

  test('the parasites of a crowd of its own line cost it: it stays less numerous than without them', () => {
    const many = (ills: number): number => [1, 2, 3].reduce((n, seed) => n + lived(seed, 4000, { ills }, [coming(1, 1, {})]).animals.length, 0);
    expect(many(0.3)).toBeLessThan(many(0));
  });
});

/** An island with only these on it, each of a line of its own, put near a place with room. */
function only(laws: Partial<Laws>, some: Partial<Record<Gene, number>>[], at: (k: number) => [number, number], lineOf = (k: number): number => k + 1): { e: Ecosystem; all: Animal[] } {
  const spot = [...country.land.keys()].find((k) => [-12, 0, 12].every((x) => [-12, 0, 12].every((y) => country.land[k + x + y * WIDE] === 1)))!;
  const landings = some.map((genes, k): Landing => ({ at: 120, line: lineOf(k), genes: like({ along: 0.5, ...genes }), x: (spot % WIDE) + 0.5, y: Math.floor(spot / WIDE) + 0.5, many: 1 }));
  const e = lived(6, 120, laws, landings);
  e.animals.forEach((a, k) => Object.assign(a, { x: landings[k]!.x + at(k)[0], y: landings[k]!.y + at(k)[1], span: 1e9 }));
  return { e, all: e.animals };
}
const apart = (all: Animal[]): number => {
  const [x, y] = [all.reduce((s, a) => s + a.x, 0) / all.length, all.reduce((s, a) => s + a.y, 0) / all.length];
  return all.reduce((s, a) => s + Math.hypot(a.x - x, a.y - y), 0) / all.length;
};

test('the herd is in the genes: the same animals gather or scatter as theirs say', () => {
  const spread = (together: number): number => {
    const { e, all } = only({ hunting: false, ease: 1 }, Array.from({ length: 8 }, () => ({ diet: 0, together, apart: 0.2 })), (k) => [(k % 3) * 4 - 4, Math.floor(k / 3) * 4 - 4], () => 1);
    live(e, 45);
    return apart(all);
  };
  expect(spread(1)).toBeLessThan(spread(0) * 0.8);
});

describe('hunting', () => {
  const hunters = Array.from({ length: 6 }, () => ({ diet: 0.95 }));
  test('nobody is eaten where hunting is not a law', () => {
    expect(lived(3, 2500, { hunting: false }).kills).toBe(0);
    expect(lived(3, 2500).kills).toBeGreaterThan(0);
  });
  test('hunters spare their own family, and not another, however alike', () => {
    const kills = (lineOf: (k: number) => number): number => {
      const { e, all } = only({}, hunters, (k) => [k * 0.3, 0], lineOf);
      for (const a of all) a.store = 0.4 * a.mass;
      return live(e, 60).kills;
    };
    expect(kills(() => 1)).toBe(0);
    expect(kills((k) => k + 1)).toBeGreaterThan(0);
  });
  test('company protects: a strike at one of a crowd fails more often than at one alone', () => {
    const kills = (confusion: boolean): number => {
      let sum = 0;
      for (let n = 0; n < 14; n++) {
        const prey = Array.from({ length: 7 }, () => ({ diet: 0, size: 0.2, fear: 0, speed: 0 }));
        const { e, all } = only({ confusion }, [{ diet: 0.95, size: 0.5, speed: 0.8, sight: 0.8, view: 0 }, ...prey], (k) => (k ? [2 + (k % 3) * 0.5 + n * 0.05, Math.floor(k / 3) * 0.5] : [0, 0]), (k) => (k ? 2 : 1));
        all[0]!.store = 0.4;
        sum += live(e, 24).kills;
      }
      return sum;
    };
    expect(kills(true)).toBeLessThan(kills(false));
  });
});

test('a child takes each gene from one parent or the other, and only some of them move', () => {
  const c = chance(2);
  const [a, b] = [0.3, 0.6].map((v) => Float64Array.from({ length: COUNT }, () => Math.fround(v + 0.2 * c()))) as [Float64Array, Float64Array];
  const same = young(a, b, c, 0, 0.2);
  same.forEach((v, k) => expect([a[k], b[k]]).toContain(v));
  const moved = Array.from({ length: 300 }, () => young(a, null, c, 0.2, 0.2)).flatMap((g) => [...g].filter((v, k) => v !== a[k])).length;
  expect(moved / (300 * COUNT)).toBeGreaterThan(0.15);
  expect(moved / (300 * COUNT)).toBeLessThan(0.25);
  expect(alike(a, a)).toBe(true);
  expect(unlike(a, Float64Array.from(a, (v, k) => (k === G.diet ? 1 : v)))).toBeGreaterThan(0.25);
});

test('the census counts everyone once', () => {
  const e = lived(8, 2500);
  const { count, lines } = census(e);
  expect(count.grazers + count.both + count.hunters).toBe(e.animals.length);
  expect(Object.values(lines).reduce((x, y) => x + y)).toBe(e.animals.length);
});

describe('why a family looks as it does', () => {
  const was: Lead = { kind: 1, of: 0, many: 9, shown: 0.9, generation: 0, living: 'grazers' };
  const [hunted, alone] = [3, 0].map((hunters) => ({ generation: 9, count: { grazers: 9, both: 0, hunters }, lines: {}, skins: {}, reefs: { living: 0, ruins: 0 } }));
  test.each([
    [0.9, 0.88, 'seen'],
    [0.9, 0.6, 'sorted'],
    [0.9, 0.4, 'hidden'],
    [0.4, 0.42, null], // it came as hard to see as it is
    [0.5, 0.9, 'seen'],
  ] as const)('from how far off it is made out: %d, then %d', (before, shown, why) => {
    const now = { ...was, shown };
    expect(reason({ ...was, shown: before }, now, hunted!)).toBe(why);
    expect(reason({ ...was, shown: before }, now, alone!)).toBeNull(); // nobody hunts it
    expect(reason({ ...was, shown: before }, { ...now, living: 'hunters' }, alone!)).toBe(why);
  });
});
