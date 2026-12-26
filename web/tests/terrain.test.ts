// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
import { describe, expect, it } from 'vitest';
import { haunt } from '../src/creatures/shore';
import { isCall, type Tree } from '../src/drawing/plan';
import { written } from '../src/formula';
import { CLIMATES } from '../src/world/climates';
import { chance, type Field, HALF, settle, type Spot } from '../src/world/land';
import { nature, type Nature, SHAPES } from '../src/world/nature';
import { ROLES } from '../src/world/places';
import { drawn, FINE, homeland, reached, relief, type Relief } from '../src/world/terrain';
import { wilds } from '../src/world/wilds';
import { read } from '../tools/genome.mjs';

const IMAGES: Record<string, Field> = {
  black: () => 0, white: () => 1, 'a slope': (x) => x, 'a slope the other way': (_, y) => -y,
  waves: (x, y) => 0.5 + 0.5 * Math.sin(x * 9) * Math.cos(y * 7), stripes: (x) => (Math.floor(x * 12) % 2 ? 1 : 0),
  squares: (x, y) => ((Math.floor(x * 5) + Math.floor(y * 5)) % 2 ? 1 : 0), dust: (x, y) => Math.abs(Math.sin(x * 991 + y * 4177) * 43758) % 1,
  'one light dot': (x, y) => (Math.hypot(x - 0.6, y + 0.6) < 0.1 ? 1 : 0), 'one dark dot': (x, y) => (Math.hypot(x, y) < 0.3 ? 0 : 1),
  'a ring': (x, y) => (Math.abs(Math.hypot(x, y) - 0.6) < 0.1 ? 1 : 0), 'light at the edges': (x, y) => Math.max(Math.abs(x), Math.abs(y)),
};
const cases: [string, Nature, Relief?][] = [
  ...SHAPES.flatMap((shape) => [1, 2, 3].map((seed): [string, Nature] => [`${shape} ${seed}`, nature(seed, { shape })])),
  ['towers that nobody can cross', nature(2019, { shape: 'towers' })],
  ...Object.entries(IMAGES).flatMap(([name, form], i) => [0, 1].map((k): [string, Nature, Relief] => {
    const shape = SHAPES[(2 * i + k) % SHAPES.length]!;
    return [`${name}, as ${shape}`, nature(i, { shape }), relief(form)];
  })),
];

describe.each(cases)('an island grown from %s', (_, own, image) => {
  const land = homeland(own, image);
  const { sites, gate, paths, coast } = land.plan;

  it('has the sea on every side, and somewhere to go', () => {
    expect([...land.heights].every(Number.isFinite)).toBe(true);
    for (let i = -HALF; i <= HALF; i++) for (const [x, z] of [[i, -HALF], [i, HALF], [-HALF, i], [HALF, i]] as const) expect(land.height(x, z)).toBeLessThan(-3);
    const dry = land.heights.filter((h) => h > 0).length / land.heights.length;
    expect(dry).toBeGreaterThan(0.1);
    expect(dry).toBeLessThan(0.5);
    expect(sites.summit.h).toBeGreaterThan(sites.landing.h + 5);
  });

  it('has room by the sea for creatures', () => {
    const middle = haunt(land);
    let [dry, all] = [0, 0];
    for (let a = 0; a < 6.28; a += 0.3) for (const r of [2, 4, 6]) (all++, (dry += Number(land.height(middle.x + r * Math.cos(a), middle.z + r * Math.sin(a)) > 0.25)));
    expect(dry / all).toBeGreaterThan(0.75);
  });

  it('lets whoever lands go to all its places on foot, along paths they can climb', () => {
    expect(reached(land, [...Object.values(sites), gate])).toBe(true);
    for (const path of paths) for (const s of path) expect(land.height(s.x, s.z)).toBeGreaterThan(-0.9);
  });

  it('keeps its places apart, and dry but for the cove', () => {
    const { cove, ...dry } = sites;
    for (const s of [...Object.values(dry), gate]) expect(land.height(s.x, s.z)).toBeGreaterThan(0.5);
    expect(land.height(cove.x, cove.z)).toBeLessThan(0);
    const all: Spot[] = Object.values(sites);
    all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(20)));
  });

  it('has room for what grows', () => {
    const taken = paths.flatMap((p) => p.map((s) => ({ ...s, r: 1.4 })));
    const many = (wish: Omit<Parameters<typeof settle>[1], 'many'>): number => settle(land, { many: 12, ...wish }, chance(1), taken).length;
    expect(many({ low: 1.4, high: 14, steep: 0.6, apart: 1.15, near: { ...sites.meadow, r: 20 } })).toBe(12);
    expect(many({ low: -1.7, high: 0.6, steep: 0.7, apart: 1.7, near: { ...sites.cove, r: 15 } })).toBe(12);
    expect(many({ low: 0.1, high: 1.7, steep: 0.35, apart: 0.9, near: { x: 0, z: 0, r: coast[1] + 2 }, from: coast[0] - 2 })).toBe(12);
  });
});

describe('an island of one’s own', () => {
  it('is the same at every visit', () => {
    const all = [5, 5].map((seed) => {
      const { heights, plan } = homeland(nature(seed));
      return { own: nature(seed), heights, plan, worn: wilds(nature(seed)) };
    });
    expect(all[0]).toEqual(all[1]);
  });

  it('is rarely like another: two of a hundred seldom share both their shape and their climate', () => {
    const all = Array.from({ length: 100 }, (_, seed) => nature(seed));
    expect(new Set(all.map((n) => n.shape)).size).toBe(SHAPES.length);
    expect(new Set(all.map((n) => n.climate)).size).toBe(Object.keys(CLIMATES).length);
    expect(new Set(all.map((n) => JSON.stringify([n.shape, n.climate]))).size).toBeGreaterThan(45);
    expect(new Set(all.map((n) => JSON.stringify([n.shape, n.climate, n.planting.trees, n.landmark, n.gate]))).size).toBe(100);
  });

  it('is high where its image is light', () => {
    const land = homeland(nature(3, { shape: 'hills' }), relief((x) => x));
    const side = (from: number): number => [...land.heights.keys()].filter((k) => Math.sign((k % 441) - 220) === from && land.heights[k]! > 0).length;
    expect(side(1)).toBeGreaterThan(1.5 * side(-1));
  });

  it('keeps little of the image it was made from', () => {
    expect(relief(drawn(1, 'hills'))).toHaveLength(FINE * FINE);
  });

  it('grows wild in the colours of its climate, each place in an image of its own', () => {
    const own = nature(11);
    const worn = wilds(own);
    const colours = (t: Tree): string[] => (isCall(t) ? (t.slice(1) as Tree[]).flatMap(colours) : typeof t === 'object' ? [t.rgb.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('')] : []);
    const known = new Set(Object.values(own.climate.colours).flat().map((c) => c.slice(1)));
    for (const role of ROLES) {
      expect(colours(worn[role].tree).length, role).toBeGreaterThan(0);
      for (const c of colours(worn[role].tree)) expect(known.has(c), role).toBe(true);
    }
    expect(new Set(ROLES.map((r) => JSON.stringify(worn[r].tree))).size).toBe(ROLES.length);
    // what is shown as their formula says what they are
    const formulas = ROLES.map((r) => worn[r].formula);
    expect(read(formulas).map(written)).toEqual(formulas);
  });
});
