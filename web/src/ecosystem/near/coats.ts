// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What animals wear, as those who hunt them see it: a shade and a pattern, read from an image in the terms of their genes.
// A kind that branches off wears a young one of the image it had, the nearest to what its genes have become. Nothing here draws.
import type { Cloth } from '../../creatures/garden';
import { clamp, G, type Genome } from '../genes';

/** Three genes, as an image has them. */
export type Look = Record<'coat' | 'coarse' | 'strong', number>;

const [DARK, PALE] = [0.28, 0.6]; // how light images are, for the most part
const [SAND, ROCK] = [0.12, 0.88];
const [FINE, COARSE] = [0.02, 0.6]; // the size of what is drawn on a body, against its length
const VIVID = 0.42; // how far from their average the colours of the strongest pattern are

/** How an image looks on a body where it is repeated `grain` times. `pixels` are those of a square, four numbers each. */
export function lookOf(pixels: ArrayLike<number>, grain: number): Look {
  const size = Math.sqrt(pixels.length / 4);
  const mean = [0, 0, 0];
  let light = 0;
  for (let k = 0; k < pixels.length; k += 4) {
    const [r, g, b] = [0, 1, 2].map((c) => pixels[k + c]! / 255) as [number, number, number];
    light += Math.sqrt(0.3 * r ** 2.2 + 0.6 * g ** 2.2 + 0.1 * b ** 2.2);
    [r, g, b].forEach((v, c) => (mean[c]! += v));
  }
  const all = size * size;
  let [spread, step] = [0, 0];
  for (let k = 0; k < pixels.length; k += 4) {
    const apart = (other: (c: number) => number): number => Math.hypot(...[0, 1, 2].map((c) => pixels[k + c]! / 255 - other(c)));
    spread += apart((c) => mean[c]! / all) ** 2 / all;
    if ((k / 4) % size < size - 1) step += apart((c) => pixels[k + 4 + c]! / 255) / all / 2;
    if (k < (all - size) * 4) step += apart((c) => pixels[k + size * 4 + c]! / 255) / all / 2;
  }
  const wide = (4 * Math.sqrt(spread)) / (step + 1e-6) / size / grain; // from one light place to the next
  return {
    coat: clamp(ROCK - ((ROCK - SAND) * (light / all - DARK)) / (PALE - DARK), SAND, ROCK), // at home on ground as pale as itself, and hard to see there
    coarse: clamp(Math.log(wide / FINE) / Math.log(COARSE / FINE)),
    strong: clamp(Math.sqrt(spread) / VIVID),
  };
}

/** The colour of the ground it is hard to see on, from pale sand to dark rock. */
const COATS = [[SAND, 0.8, 0.56, 0.4], [0.5, 0.33, 0.42, 0.27], [ROCK, 0.17, 0.15, 0.24]] as const;
export function coatOf(v: number): [number, number, number] {
  const [a, b] = v < 0.5 ? [COATS[0], COATS[1]] : [COATS[1], COATS[2]];
  const t = clamp((v - a[0]) / (b[0] - a[0]));
  return [1, 2, 3].map((k) => a[k]! + (b[k]! - a[k]!) * t) as [number, number, number];
}

/** What its own genes make of the image that its kind wears: how much of each colour, how much larger what is drawn there is,
 * and how much stronger, 1 being as it was. */
export type Cut = { shade: [number, number, number]; larger: number; stronger: number };
export function cut(genes: Genome, worn: Look): Cut {
  const [now, was] = [coatOf(genes[G.coat]!), coatOf(worn.coat)];
  return {
    shade: now.map((v, k) => clamp((v + 0.12) / (was[k]! + 0.12), 0.3, 2.2)) as [number, number, number],
    larger: clamp((COARSE / FINE) ** (genes[G.coarse]! - worn.coarse), 0.55, 1.8),
    stronger: clamp((genes[G.strong]! + 0.1) / (worn.strong + 0.1), 0.35, 2),
  };
}

/** How far an image is from what some genes would have. */
export const unlikeGenes = (look: Look, genes: Genome): number => Math.hypot(...(['coat', 'coarse', 'strong'] as const).map((g) => look[g] - genes[G[g]]!));

/** Where the young of an image come from, and what is remembered of those that are worn. */
export type Weaver = {
  /** What a kind wears, if that was chosen before. `skin` is what the kind before it does. */
  worn: (kind: number, skin: Cloth) => Cloth | undefined;
  /** The young of that image, always the same ones for the same chance. None if it has no genes, as a photo. */
  young: (kind: number, skin: Cloth, chance: number) => Promise<Cloth[]>;
  chosen: (kind: { id: number; line: number; from: number }, skin: Cloth) => void;
};
