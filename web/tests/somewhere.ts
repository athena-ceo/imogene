// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A small island to try life on, and some who come ashore: drawn by nobody.
import { ashore, type Country, survey, WIDE } from '../src/ecosystem/country';
import type { Landing } from '../src/ecosystem/ecosystem';
import { type Gene, GENES } from '../src/ecosystem/genes';

/** A round hill with a steep side, a pond, and a ledge nobody could leave. */
export const country: Country = survey({
  height: (x, z) => (Math.hypot(x - 20, z) < 6 ? -1 : Math.max(-2, 6 - Math.hypot(x, z) / 9)),
  slope: (x, z) => (x < -20 && x > -26 ? 0.75 : Math.abs(Math.hypot(x + 35, z) - 5) < 1.5 ? 2 : 0.1),
  blocked: (x, z) => Math.hypot(x, z - 20) < 3,
});
export const middle = { x: WIDE / 2, y: WIDE / 2 };
/** Usual genes but for those that are said. */
export const like = (some: Partial<Record<Gene, number>>): number[] => GENES.map((g) => Math.fround(some[g] ?? { diet: 0.12, size: 0.25, speed: 0.35, sight: 0.25, view: 0.3, fear: 0.2, apart: 0.1, along: 0.5, together: 0.5, coat: 0.5, coarse: 0.4, strong: 0.5, hide: 0.1, gift: 0.4, taste: 0.5 }[g]));
export const coming = (line: number, at: number, some: Partial<Record<Gene, number>>, many = 16): Landing => {
  const genes = like(some);
  return { line, at, genes, many, ...ashore(country, genes, middle) };
};
/** Two families that graze, and one that hunts them. */
export const three = (): Landing[] => [coming(1, 1, { coat: 0.45, taste: 0.45 }), coming(2, 1, { size: 0.1, coat: 0.2, taste: 0.2 }), coming(3, 1500, { diet: 0.9, size: 0.35, speed: 0.6, sight: 0.6, view: 0.6 })];
