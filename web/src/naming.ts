// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A name for an image, at once and on the page alone: what its genes make, in the colour one sees most.
import { type Tree, isCall } from './drawing/plan';

export const TONES = ['red', 'orange', 'brown', 'yellow', 'green', 'teal', 'blue', 'violet', 'pink', 'dark', 'grey', 'pale'] as const;
export type Tone = (typeof TONES)[number];

/** Those one recognises in an image, the most telling first. What is done to a photo says more than what is laid on it. */
export const TELLING = [
  ...['engraving', 'strokes', 'solarize', 'posterize', 'duotone', 'splittone', 'mono', 'glow', 'grain', 'fade', 'focus', 'vignette', 'edges'],
  ...['reef', 'stripes', 'growth', 'diffusion', 'shell', 'seeds', 'chevrons', 'tents', 'julia', 'petals', 'horizon', 'ripple', 'spiral', 'swirl', 'tile'],
  ...['scatter', 'veins', 'cells', 'ridged', 'island', 'ink', 'bands', 'ridge', 'photo', 'photo2', 'noise', 'x'],
] as const;
export type Telling = (typeof TELLING)[number];

/** Two words for each, so that images alike do not have the same name. */
export type Naming = { things: Record<Telling, [string, string]>; tones: Record<Tone, [string, string]>; together: (thing: string, tone: string) => string };

const FAINT = 0.12; // below this much colour, a point is grey
const FEW = 0.05; // and an image is, below this much on the whole
const HUES: [number, Tone][] = [[14, 'red'], [44, 'orange'], [68, 'yellow'], [158, 'green'], [194, 'teal'], [250, 'blue'], [292, 'violet'], [344, 'pink'], [360, 'red']];

/** The colour one sees most in an image, given as RGBA rows. */
export function tone(pixels: Uint8Array): Tone {
  const seen = new Map<Tone, number>();
  const n = pixels.length / 4;
  let [light, strong] = [0, 0];
  for (let i = 0; i < pixels.length; i += 4) {
    const [r, g, b] = [pixels[i]! / 255, pixels[i + 1]! / 255, pixels[i + 2]! / 255];
    const [most, least] = [Math.max(r, g, b), Math.min(r, g, b)];
    const colour = most - least;
    const middle = (most + least) / 2;
    light += middle / n;
    if (colour < FAINT) continue;
    strong += colour / n;
    const hue = (60 * (most === r ? (g - b) / colour : most === g ? (b - r) / colour + 2 : (r - g) / colour + 4) + 360) % 360;
    let name = HUES.find(([end]) => hue < end)![1];
    if (name === 'orange' && middle < 0.4) name = 'brown';
    if (name === 'red' && middle > 0.72) name = 'pink';
    seen.set(name, (seen.get(name) ?? 0) + colour);
  }
  if (strong < FEW) return light < 0.3 ? 'dark' : light < 0.7 ? 'grey' : 'pale';
  return [...seen].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

function genes(tree: Tree, found = new Set<string>()): Set<string> {
  if (!isCall(tree)) return found;
  found.add(tree[0]);
  for (const part of tree.slice(1)) genes(part as Tree, found);
  return found;
}

/** The same image always has the same name, unless another has taken it. */
export function propose(naming: Naming, tree: Tree, seen: Tone, id: string, taken: string[]): string {
  const there = genes(tree);
  const things = naming.things[TELLING.find((g) => there.has(g)) ?? 'x'];
  const tones = naming.tones[seen];
  const first = parseInt(id.slice(0, 4), 16) || 0;
  const all = [0, 1, 2, 3].map((k) => first + k).map((k) => naming.together(things[k & 1]!, tones[(k >> 1) & 1]!));
  for (let more = 1; ; more++) {
    const free = all.map((name) => (more > 1 ? `${name} ${more}` : name)).find((name) => !taken.includes(name));
    if (free) return free;
  }
}
