// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a small image is like, and whether it is worth showing.

export type Look = { light: number; contrast: number; busy: number; detail: number; print: Float32Array };
export type Fault = 'flat' | 'plain' | 'dark' | 'pale' | 'noisy' | 'twin';

const PRINT = 8;

/** Measure a small image, given as RGBA rows. */
export function measure(pixels: Uint8Array, width: number, height: number): Look {
  const n = width * height;
  const print = new Float32Array(PRINT * PRINT * 3);
  let [sum, squares, change, bends] = [0, 0, 0, 0];
  const l = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [pixels[i * 4]! / 255, pixels[i * 4 + 1]! / 255, pixels[i * 4 + 2]! / 255];
    const v = (l[i] = 0.3 * r + 0.55 * g + 0.15 * b);
    sum += v;
    // colour counts as contrast too: red beside green of one lightness is not flat
    squares += v * v + 0.12 * ((r - g) ** 2 + (g - b) ** 2);
    // how often the lightness bends: a plain gradient hardly does, however strong it is
    if (i % width > 1) bends += Math.abs(v - 2 * l[i - 1]! + l[i - 2]!);
    if (i >= 2 * width) bends += Math.abs(v - 2 * l[i - width]! + l[i - 2 * width]!);
    if (i % width) change += Math.abs(v - l[i - 1]!);
    if (i >= width) change += Math.abs(v - l[i - width]!);
    const at = (Math.floor(((Math.floor(i / width) + 0.5) / height) * PRINT) * PRINT + Math.floor((((i % width) + 0.5) / width) * PRINT)) * 3;
    [r, g, b].forEach((c, k) => (print[at + k]! += (c * PRINT * PRINT) / n));
  }
  const mean = sum / n;
  return { light: mean, contrast: Math.sqrt(Math.max(0, squares / n - mean * mean)), busy: change / (2 * n), detail: bends / (2 * n), print };
}

/** How different two images are, from 0. */
export const difference = (a: Look, b: Look): number => Math.sqrt(a.print.reduce((s, v, i) => s + (v - b.print[i]!) ** 2, 0) / a.print.length);

/** The reason to set an image aside, or null. `others` are the images already kept. */
export function fault(look: Look, others: Look[] = []): Fault | null {
  if (look.contrast < 0.075 || look.busy < 0.0085) return 'flat';
  if (look.detail < 0.0095) return 'plain';
  if (look.light < 0.1) return 'dark';
  if (look.light > 0.92) return 'pale';
  if (look.busy > 0.155) return 'noisy';
  return others.some((o) => difference(look, o) < 0.045) ? 'twin' : null;
}
