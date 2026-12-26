// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What sets one island apart: how its land is built, its climate, what grows there and what stands on its summit. All of it
// comes from one number, so that an island is the same at every visit. Nothing here draws.
import { type Climate, CLIMATES } from './climates';
import { chance } from './land';

export type Build = {
  area: number; // square metres
  high: readonly [hills: number, peak: number, wide: number]; // metres, and how wide the highest ground is
  slopes: readonly [beach: number, full: number]; // metres from the shore where hills begin, and have all their height
  curve: number; // above 1 the low ground is wide, under 1 the high ground is
  ledge: readonly [step: number, sharp: number]; // the strata: metres, and 0 to 1
  dry: number; // metres above the sea where sand gives way to grass
  held: number; // how much the sea is kept to the edges
};
const [WIDE, ROUND] = [13_000, 2.3];
export const BUILDS = {
  hills: { area: WIDE, high: [15, 9, 24], slopes: [6, 30], curve: 1.3, ledge: [ROUND, 0.6], dry: 2.5, held: 0.5 },
  atoll: { area: 10_500, high: [5, 9, 13], slopes: [5, 16], curve: 1, ledge: [ROUND, 0.1], dry: 3.2, held: 0 },
  volcano: { area: 13_500, high: [38, 0, 20], slopes: [3, 26], curve: 1.25, ledge: [4, 0.15], dry: 1.8, held: 0.3 },
  canyons: { area: 15_500, high: [19, 0, 20], slopes: [5, 13], curve: 0.7, ledge: [3.8, 0.95], dry: 2.2, held: 0.4 },
  crescent: { area: 11_500, high: [24, 4, 20], slopes: [6, 24], curve: 1.6, ledge: [ROUND, 0.5], dry: 2.5, held: 0 },
  spine: { area: 11_500, high: [34, 0, 20], slopes: [4, 22], curve: 1.5, ledge: [3, 0.35], dry: 2, held: 0.1 },
  dunes: { area: 15_000, high: [8, 5, 26], slopes: [5, 22], curve: 1.2, ledge: [ROUND, 0], dry: 6.5, held: 0.5 },
  towers: { area: 14_000, high: [27, 0, 20], slopes: [5, 12], curve: 1.1, ledge: [5, 0.3], dry: 2.2, held: 0.4 },
  terraces: { area: 14_500, high: [24, 5, 30], slopes: [5, 40], curve: 1, ledge: [3.6, 0.95], dry: 2, held: 0.5 },
} as const satisfies Record<string, Build>;
export type Shape = keyof typeof BUILDS;
export const SHAPES = Object.keys(BUILDS) as Shape[];

export const TREES = ['parasol', 'globe', 'palm', 'candle', 'fern', 'bloom'] as const;
export type Tree = (typeof TREES)[number];
export const LANDMARKS = ['shell', 'ring', 'knot', 'horn', 'coral', 'bloom'] as const;
export const GATES = ['ribs', 'tusks', 'ring'] as const;
export type Planting = {
  /** The tree of the grove, and that of the rest of the island. */
  trees: readonly [Tree, Tree];
  many: readonly [grove: number, elsewhere: number];
  tall: number; // 1 is usual
  flowers: readonly [many: number, tall: number];
  corals: readonly [many: number, large: number];
  cushions: readonly [many: number, large: number];
  grass: readonly [thick: number, tall: number];
};
export type Nature = { seed: number; shape: Shape; build: Build; climate: Climate; planting: Planting; landmark: (typeof LANDMARKS)[number]; gate: (typeof GATES)[number] };

export function nature(seed: number, known: { shape?: Shape; climate?: keyof typeof CLIMATES } = {}): Nature {
  const random = chance(seed ^ 0x1d3a);
  const between = (a: number, b: number): number => a + (b - a) * random();
  const one = <T>(all: readonly T[]): T => all[Math.floor(random() * all.length)]!;
  const some = (a: number, b: number): number => Math.round(between(a, b));
  const [shape, climate] = [one(SHAPES), one(Object.keys(CLIMATES) as (keyof typeof CLIMATES)[])];
  const first = one(TREES);
  const lavish = one(['trees', 'flowers', 'corals', 'cushions', 'grass'] as const); // each island has more of something
  const much = (what: typeof lavish): number => (lavish === what ? 2 : between(0.35, 1));
  const planting: Planting = {
    trees: [first, one(TREES.filter((t) => t !== first))],
    many: [some(7, 11), Math.round(9 * much('trees'))],
    tall: lavish === 'trees' ? between(1.2, 1.7) : between(0.75, 1.15),
    flowers: [Math.round(28 * much('flowers')), lavish === 'flowers' ? between(1.3, 2.2) : between(0.6, 1.1)],
    corals: [Math.round(22 * much('corals')), lavish === 'corals' ? between(1.4, 2.2) : between(0.7, 1.1)],
    cushions: [Math.round(16 * much('cushions')), lavish === 'cushions' ? between(1.6, 2.4) : between(0.7, 1.1)],
    grass: [lavish === 'grass' ? 1.4 : between(0.15, 0.8), lavish === 'grass' ? between(1.4, 2) : between(0.5, 1.1)],
  };
  const its = known.shape ?? shape;
  return { seed, shape: its, build: BUILDS[its], climate: CLIMATES[known.climate ?? climate], planting, landmark: one(LANDMARKS), gate: one(GATES) };
}
