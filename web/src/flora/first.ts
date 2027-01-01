// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The first of each line that grows on land.
import { type Genes, type PartName, type Plant } from './genome';

/** What a plant has unless it says otherwise: one thin stem with a few plain leaves. */
const PLAIN: Genes = {
  frame: { shoots: 1, spread: 0.3, first: 14, years: 0, vigour: 1.6, rule: 0.5, wake: 0, fork: 0, arms: 3, open: 0.8, light: 0.4, rise: 0.2, bare: 0, crowd: 0 },
  stem: { tall: 1, stout: 0.02, pipe: 2.2, taper: 0.4, bulge: 0, ribs: 0, ridge: 0, rings: 0, lean: 0.05, curve: 0.1, wander: 0.05, turn: 2.4 },
  leaf: { whorl: 1, keep: 12, long: 0.3, wide: 0.05, peak: 0.4, stalk: 0.08, lobes: 0, deep: 0, parts: 0, splay: 1.1, droop: 0.4, curl: 0, fold: 0.3, thick: 0, less: 0 },
  flower: { bloom: 0, spike: 0, rays: 0, ray: 0.15, petals: 8, rows: 1, petal: 0.1, broad: 0.35, point: 0.6, cup: 0.3, roll: 0, heart: 0.03, dome: 0.5, seeds: 0, nod: 0, fruit: 0, berry: 0.05 },
  guard: { thorns: 0, thorn: 0.03, tough: 0.1, bitter: 0 },
};
const plant = (seed: number, colours: Plant['colours'], own: { [P in PartName]?: Partial<Genes[P]> }): Plant => ({ seed, colours, genes: Object.fromEntries(Object.entries(PLAIN).map(([p, g]) => [p, { ...g, ...own[p as PartName] }])) as Genes });

export const FLORA = {
  shade: plant(3, { bark: [0.05, 0.35, 0.34], leaf: [0.38, 0.45, 0.34], young: [0.2, 0.62, 0.55], petal: [0.95, 0.7, 0.8], heart: [0.07, 0.85, 0.55] }, {
    frame: { first: 7, years: 9, vigour: 1.7, rule: 0.5, wake: 0.75, open: 0.95, light: 0.5, rise: 0.1, bare: 0.7 }, stem: { tall: 4.4, stout: 0.24, pipe: 2, taper: 0.1, wander: 0.14, curve: 0.25, turn: 2.4 },
    leaf: { whorl: 2, keep: 3, long: 0.4, wide: 0.11, peak: 0.5, splay: 1.2, droop: 0.5 }, flower: { fruit: 0.5, berry: 0.07 },
  }),
  spire: plant(5, { bark: [0.03, 0.4, 0.28], leaf: [0.45, 0.5, 0.34], young: [0.38, 0.5, 0.56], petal: [0.1, 0.7, 0.6], heart: [0.02, 0.6, 0.38] }, {
    frame: { first: 9, years: 11, vigour: 1.9, rule: 0.66, wake: 0.95, open: 1.3, light: 0.15, rise: -0.03, bare: 0.2 }, stem: { tall: 5.4, stout: 0.15, pipe: 1.9, taper: 0.5, wander: 0.05, curve: 0.04, lean: 0.02, turn: 2.4 },
    leaf: { whorl: 4, keep: 5, long: 0.27, wide: 0.03, peak: 0.3, stalk: 0, splay: 1.1, droop: 0.7, fold: 0.1 }, flower: { fruit: 0.35, berry: 0.09 }, guard: { tough: 0.6, bitter: 0.1 },
  }),
  parasol: plant(8, { bark: [0.06, 0.3, 0.52], leaf: [0.45, 0.4, 0.32], young: [0.3, 0.5, 0.52], petal: [0.12, 0.6, 0.8], heart: [0.02, 0.8, 0.45] }, {
    frame: { first: 7, years: 9, vigour: 3, rule: 0.5, wake: 0, fork: 1, arms: 2, open: 0.62, light: 0.35, rise: 0.12 }, stem: { tall: 3.5, stout: 0.34, pipe: 1.85, taper: 0, wander: 0.06, rings: 0.03 },
    leaf: { whorl: 5, keep: 3, long: 0.55, wide: 0.03, peak: 0.25, stalk: 0, splay: 1.35, droop: 0.15, fold: 0.3 }, guard: { tough: 0.5, bitter: 0.3 },
  }),
  weeper: plant(13, { bark: [0.09, 0.3, 0.3], leaf: [0.24, 0.5, 0.48], young: [0.17, 0.75, 0.66], petal: [0.9, 0.7, 0.8], heart: [0.13, 0.8, 0.6] }, {
    frame: { first: 15, years: 7, vigour: 3.2, rule: 0.7, wake: 0.6, open: 0.9, light: 0.1, rise: -0.5, bare: 0.7 }, stem: { tall: 4.4, stout: 0.16, pipe: 2.1, wander: 0.1, curve: 0.4, lean: 0.1 },
    leaf: { whorl: 2, keep: 18, long: 0.5, wide: 0.05, peak: 0.35, stalk: 0.04, splay: 0.8, droop: 1.4 },
  }),
  bottle: plant(21, { bark: [0.05, 0.4, 0.58], leaf: [0.33, 0.45, 0.35], young: [0.22, 0.6, 0.55], petal: [0.93, 0.75, 0.68], heart: [0.13, 0.9, 0.6] }, {
    frame: { first: 13, years: 5, vigour: 2.3, rule: 0.47, wake: 0.16, fork: 0.5, arms: 3, open: 1, light: 0.5, rise: 0.15, bare: 0.85 }, stem: { tall: 2.5, stout: 0.24, pipe: 1.55, bulge: 1.25, taper: 0.55, rings: 0.025, wander: 0.14 },
    leaf: { whorl: 2, keep: 2, long: 0.26, wide: 0.07, peak: 0.65, splay: 1.2 }, flower: { bloom: 0.55, petals: 5, petal: 0.17, broad: 0.6, cup: 0.3, heart: 0.025, dome: 1 },
  }),
  palm: plant(34, { bark: [0.07, 0.35, 0.45], leaf: [0.4, 0.5, 0.34], young: [0.24, 0.6, 0.52], petal: [0.1, 0.8, 0.7], heart: [0.06, 0.9, 0.52] }, {
    frame: { first: 40, crowd: 0.9 }, stem: { tall: 4.1, stout: 0.13, taper: 0.25, rings: 0.1, lean: 0.25, curve: 0.45, wander: 0 },
    leaf: { keep: 20, long: 1.75, wide: 0.24, peak: 0.4, stalk: 0.14, parts: 21, splay: 1.75, droop: 1.25, fold: 0.4 }, flower: { fruit: 0.25, berry: 0.1 }, guard: { tough: 0.4 },
  }),
  sunwheel: plant(55, { bark: [0.25, 0.4, 0.36], leaf: [0.32, 0.5, 0.35], young: [0.24, 0.6, 0.5], petal: [0.125, 0.95, 0.55], heart: [0.05, 0.75, 0.36] }, {
    frame: { first: 16 }, stem: { tall: 2.1, stout: 0.045, taper: 0.45, curve: 0.3 },
    leaf: { keep: 13, long: 0.5, wide: 0.15, peak: 0.34, stalk: 0.22, splay: 1.25, droop: 0.9, fold: 0.2, less: 0.45 }, flower: { bloom: 1, petals: 19, rows: 2, petal: 0.42, broad: 0.3, point: 0.5, cup: 0.12, roll: 0.2, heart: 0.24, dome: 0.28, seeds: 240, nod: 0.9 },
  }),
  lily: plant(61, { bark: [0.3, 0.4, 0.3], leaf: [0.42, 0.5, 0.3], young: [0.35, 0.5, 0.48], petal: [0.97, 0.7, 0.66], heart: [0.12, 0.9, 0.62] }, {
    frame: { shoots: 4, spread: 0.26, first: 22 }, stem: { tall: 1.7, stout: 0.022, taper: 0.5, curve: 1, lean: 0.25 },
    leaf: { keep: 22, long: 0.62, wide: 0.055, peak: 0.3, stalk: 0, splay: 1, droop: 0.9, curl: 0.18, fold: 0.5, less: 0.7 }, flower: { bloom: 1, petals: 6, rows: 1, petal: 0.5, broad: 0.4, point: 0.55, cup: 0.5, roll: -0.7, heart: 0.045, dome: 1.2, seeds: 24, nod: 0.5 },
  }),
  bells: plant(73, { bark: [0.3, 0.35, 0.34], leaf: [0.36, 0.42, 0.33], young: [0.3, 0.45, 0.48], petal: [0.77, 0.6, 0.62], heart: [0.12, 0.7, 0.72] }, {
    frame: { shoots: 3, spread: 0.35, first: 30 }, stem: { tall: 2, stout: 0.028, taper: 0.7, curve: 0.25 },
    leaf: { whorl: 2, keep: 30, long: 0.5, wide: 0.1, peak: 0.5, stalk: 0.12, splay: 1.35, droop: 0.9, less: 0.5 }, flower: { bloom: 0, spike: 0.62, petals: 6, petal: 0.17, broad: 0.68, point: 0.7, cup: 0.82, roll: 0.5, heart: 0.02, dome: 1, nod: 0.9 }, guard: { bitter: 0.7 },
  }),
  lace: plant(77, { bark: [0.3, 0.35, 0.38], leaf: [0.33, 0.4, 0.36], young: [0.27, 0.45, 0.5], petal: [0.1, 0.5, 0.9], heart: [0.2, 0.7, 0.55] }, {
    frame: { shoots: 3, spread: 0.3, first: 9, years: 2, vigour: 2.2, rule: 0.55, wake: 0.3, open: 0.5, rise: 0.5, bare: 0.3 }, stem: { tall: 1.8, stout: 0.03, pipe: 2.6, taper: 0.4, curve: 0.2 },
    leaf: { keep: 12, long: 0.6, wide: 0.16, peak: 0.35, stalk: 0.25, parts: 9, lobes: 5, deep: 0.6, splay: 1.2, droop: 0.8, less: 0.85 }, flower: { bloom: 1, rays: 44, ray: 0.36, petals: 5, petal: 0.055, broad: 0.7, cup: 0.25, heart: 0.016, dome: 0.8 },
  }),
  fern: plant(89, { bark: [0.06, 0.4, 0.28], leaf: [0.38, 0.55, 0.34], young: [0.23, 0.7, 0.52], petal: [0.1, 0.6, 0.6], heart: [0.07, 0.7, 0.5] }, {
    frame: { first: 17 }, stem: { tall: 0.45, stout: 0.09, taper: 0.5, rings: 0.1, curve: 0 },
    leaf: { keep: 17, long: 1.7, wide: 0.25, peak: 0.3, stalk: 0.1, parts: 17, splay: 1.25, droop: 1.3, curl: 0.55, fold: 0.15 },
  }),
  reed: plant(97, { bark: [0.2, 0.45, 0.48], leaf: [0.28, 0.5, 0.4], young: [0.2, 0.6, 0.58], petal: [0.1, 0.4, 0.8], heart: [0.09, 0.5, 0.5] }, {
    frame: { shoots: 13, spread: 0.6, first: 11 }, stem: { tall: 3.6, stout: 0.045, taper: 0.5, rings: 0.13, lean: 0.06, curve: 0.12 },
    leaf: { whorl: 2, keep: 7, long: 0.55, wide: 0.045, peak: 0.25, stalk: 0.05, splay: 1.3, droop: 1, fold: 0.3 }, guard: { tough: 0.7 },
  }),
  tussock: plant(101, { bark: [0.17, 0.45, 0.45], leaf: [0.24, 0.5, 0.42], young: [0.14, 0.65, 0.62], petal: [0.09, 0.75, 0.84], heart: [0.07, 0.6, 0.7] }, {
    frame: { shoots: 10, spread: 0.26, first: 24 }, stem: { tall: 1.75, stout: 0.011, taper: 0.3, lean: 0.14, curve: 0.5 },
    leaf: { whorl: 1, keep: 22, long: 1.15, wide: 0.036, peak: 0.25, stalk: 0, splay: 0.7, droop: 1.2, fold: 0.5, less: 0.9 }, flower: { bloom: 0.3, spike: 0.4, petals: 5, petal: 0.17, broad: 0.3, cup: 0.75, heart: 0.014, dome: 1.2 },
  }),
  candle: plant(113, { bark: [0.42, 0.35, 0.36], leaf: [0.38, 0.4, 0.42], young: [0.3, 0.5, 0.55], petal: [0.96, 0.85, 0.62], heart: [0.13, 0.95, 0.6] }, {
    frame: { first: 15, years: 4, vigour: 3.1, rule: 0.42, wake: 0.24, open: 1.45, light: 0.1, rise: 0.9 }, stem: { tall: 2.9, stout: 0.2, pipe: 3.2, taper: 0.1, ribs: 11, ridge: 0.2, wander: 0.02, curve: 0.04 },
    leaf: { keep: 0 }, flower: { bloom: 0.8, petals: 14, rows: 2, petal: 0.17, broad: 0.35, cup: 0.35, heart: 0.045, dome: 0.8, seeds: 20 }, guard: { thorns: 9, thorn: 0.075, tough: 0.5 },
  }),
  barrel: plant(127, { bark: [0.45, 0.32, 0.36], leaf: [0.4, 0.4, 0.42], young: [0.3, 0.5, 0.5], petal: [0.06, 0.95, 0.6], heart: [0.14, 0.95, 0.66] }, {
    frame: { shoots: 4, spread: 0.55, first: 6 }, stem: { tall: 0.72, stout: 0.23, taper: 0.1, bulge: 0.75, ribs: 16, ridge: 0.22, lean: 0.03, wander: 0, curve: 0 },
    leaf: { keep: 0 }, flower: { bloom: 1, petals: 18, rows: 3, petal: 0.19, broad: 0.32, cup: 0.4, heart: 0.05, dome: 0.6, seeds: 24 }, guard: { thorns: 12, thorn: 0.12, tough: 0.6 },
  }),
  blade: plant(139, { bark: [0.1, 0.3, 0.45], leaf: [0.46, 0.34, 0.4], young: [0.36, 0.36, 0.58], petal: [0.12, 0.85, 0.62], heart: [0.03, 0.8, 0.5] }, {
    frame: { first: 30 }, stem: { tall: 0.34, stout: 0.13, taper: 0.55, curve: 0 },
    leaf: { keep: 30, long: 1.05, wide: 0.13, peak: 0.42, stalk: 0, splay: 1.4, droop: -0.35, fold: 0.5, thick: 0.34 }, guard: { tough: 0.8, bitter: 0.5 },
  }),
} as const satisfies Record<string, Plant>;
export type Kind = keyof typeof FLORA;
export const KINDS = Object.keys(FLORA) as Kind[];
