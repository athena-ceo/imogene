// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The genes of what stays in one place. Six ways to grow, which hardly ever change, and numbers that do at every birth.
import { chance } from '../creatures/exact';
import { type Genome as Silica, varied } from '../silica/genome';
import { clamp } from '../silica/space';

type Range = readonly [number, number];
/** Lengths are in metres. */
export const HABITS = {
  /** It reaches for free room, and divides where there is some on two sides. */
  branch: { tall: [0.5, 3], wide: [0.4, 2], flat: [0.06, 1], low: [0.05, 0.85], round: [0, 0.9], many: [60, 2200], apart: [0.022, 0.16], rise: [-0.2, 0.9], wander: [0, 0.5], thin: [0.008, 0.06], pipe: [1.9, 3.4], knob: [0, 0.7], soft: [0, 1] },
  /** Stems that carry leaves, each turned from the one before. */
  frond: { stems: [1, 90], spread: [0, 1.4], tall: [0.3, 5], lean: [0, 0.8], thin: [0.006, 0.05], broad: [0, 0.09], leaves: [0, 46], first: [0.05, 0.5], turn: [1.6, 3.2], long: [0, 1.5], wide: [0.01, 0.16], ruffle: [0, 1], float: [0, 0.09], droop: [-0.6, 1], soft: [0.2, 1] },
  /** Arms around a mouth, on a column. */
  crown: { tall: [0.12, 1.6], wide: [0.05, 0.55], arms: [14, 190], rows: [0.05, 0.8], long: [0.15, 0.9], thin: [0.008, 0.045], swell: [0, 1.4], curl: [-1, 1.4], cup: [-0.2, 1], feather: [0, 26], barb: [0.02, 0.12], soft: [0.2, 1] },
  /** A cushion folded by the chemical signal. */
  mound: { tall: [0.3, 1.2], wide: [0.4, 1.3], lumps: [0, 0.35], feed: [0.031, 0.057], spots: [0, 1], grain: [0.25, 1], relief: [-0.1, 0.12] },
  /** Tubes open to the water at the top. */
  vase: { tubes: [1, 14], tall: [0.4, 1.9], wide: [0.08, 0.5], flare: [-0.3, 1.2], spread: [0.1, 0.8], lean: [0, 0.6], feed: [0.031, 0.057], spots: [0, 1], grain: [0.25, 1], relief: [-0.06, 0.06] },
  /** A skeleton of glass, grown as the living reefs of the island are. */
  glass: { tall: [0.7, 2.2] },
} as const satisfies Record<string, Record<string, Range>>;
export type Habit = keyof typeof HABITS;
export type Genes<H extends Habit> = Record<keyof (typeof HABITS)[H], number>;
export type Hsl = [hue: number, saturation: number, lightness: number];
/** `colours`: of its foot, of most of it, and of what grew last. `dots`: how much of it is covered by small polyps or pores. */
export type Rooted = { [H in Habit]: { habit: H; genes: Genes<H>; seed: number; colours: [Hsl, Hsl, Hsl]; dots: number; silica?: Silica } }[Habit];

const WHOLE = new Set(['stems', 'leaves', 'arms', 'feather', 'tubes', 'many']);

/** What came of a first one: each of these was chosen among the young of the one before. */
export const descended = (first: Rooted, seeds: readonly number[]): Rooted => seeds.reduce(child, first);

/** The same seed always gives the same one. */
export function child(k: Rooted, seed: number): Rooted {
  const c = chance(seed * 977 + 5);
  const bell = (): number => (c() + c() + c() - 1.5) / 1.5;
  const near = (v: number, [a, b]: Range, far: number): number => clamp(v + bell() * (b - a) * far, a, b);
  const ranges = HABITS[k.habit] as Record<string, Range>;
  const genes = Object.fromEntries(Object.entries(k.genes).map(([name, v]) => {
    // small ones change by a share of themselves, or a blade of grass would become a plank at once
    const next = c() < 0.6 ? clamp(near(v, ranges[name]!, 0.1) * (1 + bell() * 0.5), ...ranges[name]!) : v;
    return [name, WHOLE.has(name) ? Math.round(next) : next];
  }));
  const shift = bell() * 0.13;
  const colours = k.colours.map(([h, s, l]) => [(h + shift + bell() * 0.05 + 1) % 1, clamp(s + bell() * 0.2, 0.1, 0.9), clamp(l + bell() * 0.12, 0.16, 0.86)] as Hsl);
  const silica = k.silica && varied(k.silica, seed, 0.3);
  if (silica) silica.tiles = Math.round(clamp(silica.tiles, 250, 800)); // more would be too heavy to draw
  return { ...k, genes, colours, seed, dots: clamp(k.dots + bell() * 0.3), ...(silica && { silica }) } as Rooted;
}
