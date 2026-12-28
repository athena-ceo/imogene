// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What an animal of the ecosystem inherits: how it lives, not yet how it looks. Every gene goes from 0 to 1, and what it
// is worth is said here once. Nothing here draws.
import type { Chance } from '../creatures/exact';

/** In the order they are kept in. A coat has a shade, then a pattern: how `coarse` it is, and how `strong` against the shade. The herd's three rules are Craig Reynolds's (1987), each with a strength of its own. */
export const GENES = ['diet', 'size', 'speed', 'sight', 'view', 'fear', 'apart', 'along', 'together', 'coat', 'coarse', 'strong', 'hide', 'gift', 'taste'] as const;
export type Gene = (typeof GENES)[number];
export const G = Object.fromEntries(GENES.map((g, i) => [g, i])) as Record<Gene, number>;
export const COUNT = GENES.length;
export type Genome = Float64Array;

/** Written out: a power is not the same to the last digit in every browser. */
export const sq = (v: number): number => v * v;
export const clamp = (v: number, low = 0, high = 1): number => Math.min(high, Math.max(low, v));
/** Mostly small, sometimes large, from -1 to 1. */
export const nudge = (c: Chance): number => ((c() + c() + c()) * 2) / 3 - 1;

const SURPRISE = 0.04; // of the genes that change, those that become anything at all

/** A child of one parent, or of two: each gene from either, then a few of them moved. */
export function young(a: Genome, b: Genome | null, c: Chance, often: number, far: number): Genome {
  const g = new Float64Array(COUNT);
  for (let k = 0; k < COUNT; k++) {
    g[k] = b && c() < 0.5 ? b[k]! : a[k]!;
    if (c() < often) g[k] = Math.fround(c() < SURPRISE ? c() : clamp(g[k]! + nudge(c) * far));
  }
  return g;
}

// what the genes are worth
export const mass = (g: Genome): number => 0.5 + 0.6 * g[G.size]! + 1.9 * sq(g[G.size]!);
export const topSpeed = (g: Genome): number => 0.1 + 0.7 * g[G.speed]!;
/** Eyes that look one way see further for the same cost. `narrow` is the cosine of the edge of what is seen. */
export const reach = (g: Genome): number => (2.5 + 11.5 * g[G.sight]!) * (0.75 + 0.6 * g[G.view]!);
export const narrow = (g: Genome): number => -1 + 1.8 * g[G.view]!;
/** Nobody is good at both leaves and flesh: halfway, one gets less than half of each. */
const skill = (v: number): number => v * Math.sqrt(Math.sqrt(v));
export const leaves = (g: Genome): number => skill(1 - g[G.diet]!);
export const flesh = (g: Genome): number => skill(g[G.diet]!);
/** Following and gathering can also be the opposite: going one's own way, and keeping away. */
export const signed = (v: number): number => 2 * v - 1;

const PATTERNED = 0.2;
/** How unlike two are, in what is seen and in what they eat. */
export const unlike = (a: Genome, b: Genome): number => Math.abs(a[G.diet]! - b[G.diet]!) + 0.7 * Math.abs(a[G.size]! - b[G.size]!) + 0.5 * Math.abs(a[G.coat]! - b[G.coat]!) + PATTERNED * (Math.abs(a[G.coarse]! - b[G.coarse]!) + Math.abs(a[G.strong]! - b[G.strong]!));
export const alike = (a: Genome, b: Genome): boolean => unlike(a, b) < 0.25;
