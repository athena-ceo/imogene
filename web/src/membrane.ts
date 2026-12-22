// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The irregular outline each image lives in, never two alike.

/** Eight percentages, always the same ones for one name. */
export function membrane(name: string): number[] {
  let h = 2166136261;
  for (const c of name) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return [0, 1, 2, 3].flatMap((k) => {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + k;
    const v = 40 + ((h >>> 0) % 21);
    return [v, 100 - v];
  });
}

/** As a style; `amount` goes from a rectangle, 0, to the full membrane, 1. */
export function outline(m: number[], amount = 1): string {
  const v = m.map((x) => `${(x * amount).toFixed(1)}%`);
  return `${v.slice(0, 4).join(' ')}/${v[4]} ${v[6]} ${v[7]} ${v[5]}`;
}
