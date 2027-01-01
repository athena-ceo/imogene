// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The genes of what grows on land. All of it has the same ones, a tree as well as a blade of grass, so that any two can be
// crossed, and a line can wander from one way of living to another.
import { type Chance, chance } from '../creatures/exact';
import { clamp } from '../silica/space';

type Range = readonly [number, number];
type Part = Record<string, Range>;
/** Lengths are in metres, angles in radians. What belongs together is inherited together. */
export const PARTS = {
  /** How its tips grow and divide. `rule`: how far the leading tip comes before its side shoots. `fork`: how often a tip ends, and hands over to several. `bare`: the part of a trunk without side shoots. `crowd`: how close the last joints stand. */
  frame: { shoots: [1, 70], spread: [0, 1.1], first: [3, 44], years: [0, 13], vigour: [0.6, 3.2], rule: [0.3, 0.75], wake: [0, 1], fork: [0, 1], arms: [2, 5], open: [0.25, 1.5], light: [0, 0.9], rise: [-0.5, 0.9], bare: [0, 0.9], crowd: [0, 0.94] },
  /** What a stem is like. `bulge`: water kept in it. */
  stem: { tall: [0.06, 6], stout: [0.006, 0.55], pipe: [1.5, 3.2], taper: [0, 0.9], bulge: [0, 2], ribs: [0, 18], ridge: [0, 0.3], rings: [0, 0.16], lean: [0, 0.6], curve: [0, 1], wander: [0, 0.4], turn: [1.5, 3.2] },
  /** `keep`: how many of the last joints still have theirs. `peak`: where it is widest. `parts`: pairs of leaflets, none for a leaf in one piece. `less`: how much smaller they are higher up. */
  leaf: { whorl: [1, 6], keep: [0, 44], long: [0.03, 2.3], wide: [0.006, 0.5], peak: [0.12, 0.85], stalk: [0, 0.5], lobes: [0, 9], deep: [0, 0.85], parts: [0, 30], splay: [0.15, 2.1], droop: [-0.5, 1.6], curl: [0, 1.5], fold: [-0.5, 0.9], thick: [0, 0.6], less: [0, 0.95] },
  /** `bloom`: how many of its tips flower. `spike`: the share of a stem that carries flowers. `rays`: thin stalks that spread from one place, each with a flower. */
  flower: { bloom: [0, 1], spike: [0, 0.75], rays: [0, 60], ray: [0.05, 0.6], petals: [0, 24], rows: [1, 4], petal: [0.03, 0.7], broad: [0.08, 0.75], point: [0.3, 0.85], cup: [0, 1], roll: [-0.9, 0.9], heart: [0.008, 0.28], dome: [0.1, 1.2], seeds: [0, 260], nod: [0, 1.4], fruit: [0, 1], berry: [0.02, 0.2] },
  /** What it has against being eaten, next to being tall. Each of them will cost it something once grazers choose. */
  guard: { thorns: [0, 14], thorn: [0.01, 0.16], tough: [0, 1], bitter: [0, 1] },
} as const satisfies Record<string, Part>;
export type PartName = keyof typeof PARTS;
export type Genes = { [P in PartName]: Record<keyof (typeof PARTS)[P], number> };
export type Hsl = [hue: number, saturation: number, lightness: number];
export const COLOURS = { bark: 'stem', leaf: 'leaf', young: 'leaf', petal: 'flower', heart: 'flower' } as const satisfies Record<string, PartName>;
export type Plant = { genes: Genes; colours: Record<keyof typeof COLOURS, Hsl>; seed: number };

const WHOLE = new Set(['shoots', 'first', 'years', 'arms', 'ribs', 'whorl', 'keep', 'lobes', 'parts', 'rays', 'petals', 'rows', 'seeds', 'thorns']);
const names = Object.keys(PARTS) as PartName[];
const bell = (c: Chance): number => (c() + c() + c() - 1.5) / 1.5;
const held = (name: string, v: number, [a, b]: Range): number => {
  const inside = clamp(v, a, b);
  return WHOLE.has(name) ? Math.round(inside) : inside;
};
const each = (genes: Genes, next: (v: number, range: Range, name: string, part: PartName) => number): Genes =>
  Object.fromEntries(names.map((part) => [part, Object.fromEntries(Object.entries(genes[part]).map(([name, v]) => {
    const range = (PARTS[part] as Part)[name]!;
    return [name, held(name, next(v, range, name, part), range)];
  }))])) as Genes;

/** The same seed always gives the same one. */
export function child(k: Plant, seed: number): Plant {
  const c = chance(seed * 977 + 11);
  // small ones change by a share of themselves, or a blade of grass would become a plank at once. What is absent comes seldom.
  const genes = each(k.genes, (v, [a, b]) => (c() > 0.55 ? v : v === 0 ? (c() < 0.1 ? c() * b * 0.35 : 0) : (v + bell(c) * (b - a) * 0.07) * (1 + bell(c) * 0.45)));
  const shift = bell(c) * 0.06;
  const colours = Object.fromEntries(Object.entries(k.colours).map(([name, [h, s, l]]) => {
    const far = COLOURS[name as keyof typeof COLOURS] === 'flower' ? 0.16 : 0.05; // flowers change colour more easily than leaves
    return [name, [(h + shift + bell(c) * far + 1) % 1, clamp(s + bell(c) * 0.2, 0.08, 0.95), clamp(l + bell(c) * 0.1, 0.14, 0.9)]];
  })) as Plant['colours'];
  return { genes, colours, seed };
}

/** One of two parents, which may be of any two kinds: each part comes whole from one of them, or lies between the two. */
export function cross(a: Plant, b: Plant, seed: number): Plant {
  const c = chance(seed * 1013 + 3);
  const mix = Object.fromEntries(names.map((p) => [p, c() < 0.35 ? 0.25 + 0.5 * c() : Math.round(c())])) as Record<PartName, number>;
  // two of what shows most come from each, or it could be a twin of one of them
  const shows = (['frame', 'stem', 'leaf', 'flower'] as const).map((p) => ({ p, by: c() })).sort((x, y) => x.by - y.by);
  for (const side of [0, 1]) for (const { p } of shows) if (shows.filter((s) => mix[s.p] !== 1 - side).length < 2 && mix[p] === 1 - side) mix[p] = side;
  const genes = each(a.genes, (v, _, name, part) => {
    const w = (b.genes[part] as Record<string, number>)[name]!;
    const t = mix[part];
    return v > 0 && w > 0 ? v ** (1 - t) * w ** t : v + (w - v) * t; // between 0.1 and 10 lies 1, not 5
  });
  const colours = Object.fromEntries(Object.entries(COLOURS).map(([name, part]) => {
    const [[h, s, l], [h2, s2, l2]] = [a.colours[name as keyof typeof COLOURS], b.colours[name as keyof typeof COLOURS]];
    const t = mix[part];
    const round = ((h2 - h + 1.5) % 1) - 0.5; // the short way round the circle of colours
    return [name, [(h + round * t + 1) % 1, s + (s2 - s) * t, l + (l2 - l) * t]];
  })) as Plant['colours'];
  return { genes, colours, seed };
}
