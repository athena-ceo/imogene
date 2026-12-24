// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// What a small image is like, and whether it is worth showing.
import { colours, symmetry } from './wishes';

export type Look = { light: number; contrast: number; busy: number; detail: number; colours: number; symmetry: number; print: Float32Array; photo?: number };
export type Fault = 'flat' | 'plain' | 'dark' | 'pale' | 'noisy' | 'lost' | 'twin';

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
  return { light: mean, contrast: Math.sqrt(Math.max(0, squares / n - mean * mean)), busy: change / (2 * n), detail: bends / (2 * n), colours: colours(pixels), symmetry: symmetry(l, width, height), print };
}

/** How different two images are, from 0. */
export const difference = (a: Look, b: Look): number => Math.sqrt(a.print.reduce((s, v, i) => s + (v - b.print[i]!) ** 2, 0) / a.print.length);

export const CHECKS: Record<Fault, (look: Look, others: Look[]) => boolean> = {
  flat: (l) => l.contrast < 0.075 || l.busy < 0.0085,
  plain: (l) => l.detail < 0.0095,
  dark: (l) => l.light < 0.1,
  pale: (l) => l.light > 0.92,
  noisy: (l) => l.busy > 0.155,
  lost: (l) => (l.photo ?? 1) < 0.62, // seen on contact sheets: below it one no longer finds the photo
  twin: (l, others) => others.some((o) => difference(l, o) < 0.045),
};

// ---- does an image still show its photo?

const PATCH = 12;
const REACH = 2; // a piece may have moved this far
const PIECES = 8;
export const FINER = 3; // how much larger an image is drawn for this than for the rest: lines and strokes blend into tones

type Map2 = { of: Float32Array; width: number; height: number };
type Piece = { x: number; y: number; tones: Float32Array };

/** How light and how busy each spot is, from an image drawn FINER times larger than the maps. */
export function maps(pixels: Uint8Array, width: number, height: number): Map2[] {
  const [W, H] = [width * FINER, height * FINER];
  const [light, busy] = [new Float32Array(width * height), new Float32Array(width * height)];
  const l = Float32Array.from({ length: W * H }, (_, i) => (0.3 * pixels[i * 4]! + 0.55 * pixels[i * 4 + 1]! + 0.15 * pixels[i * 4 + 2]!) / 255);
  for (let y = 1; y < H - 1; y++)
    for (let x = 1; x < W - 1; x++) {
      const [i, spot] = [y * W + x, Math.floor(y / FINER) * width + Math.floor(x / FINER)];
      light[spot]! += l[i]! / FINER ** 2;
      busy[spot]! += Math.hypot(l[i + 1]! - l[i - 1]!, l[i + W]! - l[i - W]!) / FINER ** 2;
    }
  return [light, busy].map((of) => ({ of, width, height }));
}

/** A patch of a map with its mean taken off, and how strong it is. */
function patch({ of, width }: Map2, x: number, y: number): { tones: Float32Array; strength: number } {
  const tones = Float32Array.from({ length: PATCH * PATCH }, (_, k) => of[(y + Math.floor(k / PATCH)) * width + x + (k % PATCH)]!);
  const mean = tones.reduce((a, b) => a + b, 0) / tones.length;
  let squares = 0;
  tones.forEach((v, k) => (squares += (tones[k] = v - mean) ** 2));
  return { tones, strength: Math.sqrt(squares) };
}

/** The most telling pieces of a photo, in each of its maps. */
export function pieces(photo: Map2[]): Piece[][] {
  return photo.map((map) => {
    const all: (Piece & { strength: number })[] = [];
    for (let y = 0; y + PATCH <= map.height; y += PATCH / 2)
      for (let x = 0; x + PATCH <= map.width; x += PATCH / 2) {
        const { tones, strength } = patch(map, x, y);
        if (strength > 0.1) all.push({ x, y, strength, tones: tones.map((v) => v / strength) });
      }
    return all.sort((a, b) => b.strength - a.strength).slice(0, PIECES);
  });
}

/** How well a photo shows through an image, from 0 to 1: the better half of its pieces, each sought near its own place,
 * light for dark if need be, among the tones of the image or among its lines. A photo of nothing much always shows. */
export function showing(image: Map2[], photo: Piece[][]): number {
  const scores = photo.filter((set) => set.length).flatMap((set) =>
    image.map((map) => {
      const found = set.map((piece) => {
        let best = 0;
        for (let y = Math.max(0, piece.y - REACH); y <= Math.min(map.height - PATCH, piece.y + REACH); y++)
          for (let x = Math.max(0, piece.x - REACH); x <= Math.min(map.width - PATCH, piece.x + REACH); x++) {
            if (Math.abs(x - piece.x) + Math.abs(y - piece.y) > REACH) continue;
            const { tones, strength } = patch(map, x, y);
            best = Math.max(best, Math.abs(tones.reduce((s, v, k) => s + v * piece.tones[k]!, 0)) / Math.max(0.01, strength));
          }
        return best;
      });
      const half = found.sort((a, b) => b - a).slice(0, Math.ceil(found.length / 2));
      return half.reduce((a, b) => a + b, 0) / half.length;
    }),
  );
  return scores.length ? Math.max(...scores) : 1;
}

export const FAULTS = Object.keys(CHECKS) as Fault[];

/** The first reason to set an image aside, or null. `others` are the images already kept, `off` the checks switched off. */
export const fault = (look: Look, others: Look[] = [], off: string[] = []): Fault | null =>
  FAULTS.find((f) => !off.includes(f) && CHECKS[f](look, others)) ?? null;
