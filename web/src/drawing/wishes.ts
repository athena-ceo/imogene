// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a person looks for, as far as it can be measured on a small image. The rest needs an eye, and Claude lends one.
import type { Look } from './checks';

export type Measure = 'calm' | 'lively' | 'few colours' | 'many colours' | 'dark' | 'light' | 'symmetrical' | 'not symmetrical';

export type Criterion = { name: string; lacking: string; measure: Measure | null; always: boolean };
/** What Claude's eye makes of some images, by their place: for each thing looked for, from 0 to 1. */
export type Marks = Record<number, Record<string, number>>;

const HUES = 24;
const NEAR = 2; // hues this close are shades of one colour
const APART = 8; // and from here on, as different as can be
const GREY = 0.09; // below this much colour, a point has no hue
const BESIDE_GREY = 0.5; // how much of a colour of its own grey is, beside another

/** How many colours there are: 1 for a single one. Neighbours such as yellow and green count for less than two, and a
 * small patch for more than its size, as the eye goes to it. */
export function colours(pixels: Uint8Array): number {
  const hues = new Float64Array(HUES);
  let grey = 0;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i]! / 255, pixels[i + 1]! / 255, pixels[i + 2]! / 255];
    const [x, y] = [r - (g + b) / 2, ((g - b) * Math.sqrt(3)) / 2];
    const strong = Math.hypot(x, y);
    if (strong < GREY) grey += GREY;
    else hues[Math.round((Math.atan2(y, x) / (2 * Math.PI) + 1) * HUES) % HUES]! += strong;
  }
  const found: { hue: number | null; size: number }[] = [{ hue: null, size: Math.sqrt(grey) }];
  // the strongest hue takes in those near it, then the strongest of what is left
  for (let top = hues.indexOf(Math.max(...hues)); hues[top]! > 0; top = hues.indexOf(Math.max(...hues))) {
    let all = 0;
    for (let k = -NEAR; k <= NEAR; k++) {
      const at = (top + k + HUES) % HUES;
      all += hues[at]!;
      hues[at] = 0;
    }
    found.push({ hue: top, size: Math.sqrt(all) });
  }
  const alike = (a: number | null, b: number | null): number => {
    if (a === b) return 1;
    if (a === null || b === null) return 1 - BESIDE_GREY;
    const turn = Math.abs(a - b);
    return Math.max(0, 1 - Math.min(turn, HUES - turn) / APART);
  };
  const whole = found.reduce((sum, c) => sum + c.size, 0);
  return whole ** 2 / found.reduce((sum, a) => sum + found.reduce((part, b) => part + a.size * b.size * alike(a.hue, b.hue), 0), 0);
}

/** How well an image matches itself turned over or upside down, from 0 to 1. */
export function symmetry(light: Float32Array, width: number, height: number): number {
  const mean = light.reduce((a, b) => a + b, 0) / light.length;
  const twins = [
    (x: number, y: number) => y * width + (width - 1 - x),
    (x: number, y: number) => (height - 1 - y) * width + x,
    (x: number, y: number) => (height - 1 - y) * width + (width - 1 - x),
  ];
  let own = 0;
  const shared = [0, 0, 0];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = light[y * width + x]! - mean;
      own += v * v;
      twins.forEach((twin, k) => (shared[k]! += v * (light[twin(x, y)]! - mean)));
    }
  return own ? Math.max(0, ...shared) / own : 1;
}

/** 0 at `none` and beyond, 1 at `full` and beyond, and evenly between. */
const ramp = (v: number, none: number, full: number): number => Math.min(1, Math.max(0, (v - none) / (full - none)));

/** How well an image is what was looked for, from 0 to 1; from a half up, it is. */
export const MEASURES: Record<Measure, (l: Look) => number> = {
  calm: (l) => ramp(l.busy, 0.07, 0.02),
  lively: (l) => ramp(l.busy, 0.02, 0.07),
  'few colours': (l) => ramp(l.colours, 2.9, 1.3),
  'many colours': (l) => ramp(l.colours, 1.7, 2.6),
  dark: (l) => ramp(l.light, 0.5, 0.2),
  light: (l) => ramp(l.light, 0.4, 0.7),
  symmetrical: (l) => ramp(l.symmetry, 0.4, 0.9),
  'not symmetrical': (l) => ramp(l.symmetry, 0.9, 0.4),
};

/** How well an image is what was looked for; undefined where it takes an eye and none has looked. */
export const answers = (c: Criterion, look: Look, marks: Record<string, number> = {}): number | undefined =>
  c.measure ? MEASURES[c.measure](look) : marks[c.name];
