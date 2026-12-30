// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The one place where images are drawn and sorted: a page has a single drawing engine.
import address from '../address?raw';
import { CHECKS, type Fault, type Look, difference, fault } from './drawing/checks';
import { Engine } from './drawing/engine';
import type { Tree } from './drawing/plan';
import { survey } from './drawing/survey';
import { type Criterion, type Marks, answers } from './drawing/wishes';

export const POOL = 12;
const LONGEST = 4096;
const SHAPE = 1.3; // of an image without a photo, in the pool
const sharp = (): number => Math.min(2, devicePixelRatio);
export const even = (v: number): number => Math.max(2, 2 * Math.round(v / 2));

let engine: Engine | undefined;
let current: string | undefined;
const photos = new Map<string, Promise<HTMLCanvasElement>>();
const ready = new Map<string, HTMLCanvasElement>();

/** Fetch a photo, so that images made from it can be drawn. */
export function load(photo: string): Promise<HTMLCanvasElement> {
  let found = photos.get(photo);
  if (!found) {
    found = (async () => {
      const image = new Image();
      image.src = photo;
      await image.decode();
      const scale = Math.min(1, LONGEST / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      Object.assign(canvas, { width: Math.round(image.width * scale), height: Math.round(image.height * scale) });
      canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
      ready.set(photo, canvas);
      return canvas;
    })();
    found.catch(() => photos.delete(photo));
    photos.set(photo, found);
  }
  return found;
}

/** The engine with these photos, all loaded before. Nothing may wait between this and the drawing: another image could change them. */
function drawing(photos: string[]): Engine {
  engine ??= new Engine();
  if (photos.length && photos.join() !== current) {
    engine.setPhotos(photos.map((p) => ready.get(p)!));
    current = photos.join();
  }
  return engine;
}

/** Width over height: that of the photo, the first if there are two, or that of the pool. */
export async function ratio([photo]: string[]): Promise<number> {
  if (!photo) return SHAPE;
  const canvas = await load(photo);
  return canvas.width / canvas.height;
}

/** Draw into a canvas, at twice the size and reduced, for smooth edges. */
export async function paint(canvas: HTMLCanvasElement, tree: Tree, width: number, height: number, photos: string[]): Promise<void> {
  await Promise.all(photos.map(load));
  const e = drawing(photos);
  const [w, h] = [even(width * sharp()), even(height * sharp())];
  const twice = Math.max(w, h) * 2 <= LONGEST ? 2 : 1;
  e.sheet([tree], w * twice, h * twice, 1);
  Object.assign(canvas, { width: w, height: h });
  const g = canvas.getContext('2d')!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(e.canvas, 0, 0, w, h);
}

let waiting: (() => Promise<void>)[] = [];
let busy = false;

/** Paint when nothing more pressing is being drawn, one image after another. What it gives back calls it off. */
export function paintLater(...what: Parameters<typeof paint>): () => void {
  const job = (): Promise<void> => paint(...what);
  waiting.push(job);
  if (!busy) void work();
  return () => void (waiting = waiting.filter((w) => w !== job));
}

const FRAME = 12; // milliseconds of drawing before the page may answer again

async function work(): Promise<void> {
  busy = true;
  let since = performance.now();
  for (let job = waiting.shift(); job; job = waiting.shift()) {
    await job().catch(() => undefined);
    if (performance.now() - since < FRAME) continue;
    await new Promise((done) => setTimeout(done));
    since = performance.now();
  }
  busy = false;
}

const blobOf = (canvas: HTMLCanvasElement, type: string): Promise<Blob> =>
  new Promise((done, failed) => canvas.toBlob((b) => (b ? done(b) : failed(new Error('no image'))), type, 0.95));

const ADDRESS = address.trim();

/** A copy of an image with our address, small, in its lower right corner. */
async function sign(image: HTMLCanvasElement): Promise<HTMLCanvasElement> {
  const { width, height } = image;
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const g = canvas.getContext('2d')!;
  g.drawImage(image, 0, 0); // before anything else is waited for: the engine's canvas is soon used again
  const letter = Math.min(width, height) * 0.027;
  const font = `${letter}px Federo, serif`;
  await document.fonts.load(font, ADDRESS).catch(() => undefined);
  Object.assign(g, { font, textAlign: 'right', fillStyle: '#f3d9c4', shadowColor: '#0a1a30' });
  for (const shadowBlur of [letter * 0.4, letter * 0.12]) {
    g.shadowBlur = shadowBlur;
    g.fillText(ADDRESS, width - letter, height - letter);
  }
  return canvas;
}

/** One image at full size, as a file. */
export async function file(tree: Tree, width: number, height: number, photos: string[], type = 'image/png', signed = false): Promise<Blob> {
  await Promise.all(photos.map(load));
  const e = drawing(photos);
  e.large(tree, even(width), even(height));
  return blobOf(signed ? await sign(e.canvas) : e.canvas, type);
}

/** Why an image is not shown: a check, nothing but the lack of room, or what it is instead of what is looked for. */
export type Reason = Fault | 'spare' | `not:${string}`;
export type Sorted = { shown: number[]; aside: Record<number, Reason> };

const LEFT_BEHIND = 0.85;
const SO = 0.5; // from here up, an image is what was looked for

/** Choose what is worth showing: first what is always wanted, then what is preferred. The last of the twelve is the
 * stranger, the candidate least like the others, whatever is preferred. */
export function choose(looks: Look[], off: string[] = [], known: Look[] = [], criteria: Criterion[] = [], marks: Marks = {}): Sorted {
  const aside: Sorted['aside'] = {};
  const good: number[] = [];
  // where hardly any image shows the photo, the person has bred away from it, and that is no fault
  if (looks.filter((l) => CHECKS.lost(l, [])).length > LEFT_BEHIND * looks.length) off = [...off, 'lost'];
  // what no eye has judged is neither so nor not so
  const is = (c: Criterion, i: number): number => answers(c, looks[i]!, marks[i]) ?? SO;
  const lacks = (always: boolean, i: number): Reason | undefined => {
    const [worst] = criteria.filter((c) => c.always === always && is(c, i) < SO).sort((a, b) => is(a, i) - is(b, i));
    return worst && `not:${worst.lacking}`;
  };
  const kept = [...known];
  looks.forEach((look, i) => {
    const wrong = fault(look, kept, off) ?? lacks(true, i);
    if (wrong) aside[i] = wrong;
    else {
      good.push(i);
      kept.push(look);
    }
  });
  const preferred = criteria.filter((c) => !c.always);
  const liked = (i: number): number => preferred.reduce((sum, c) => sum + is(c, i), 0);
  let shown = good;
  if (good.length > POOL) {
    const order = [...good].sort((a, b) => liked(b) - liked(a) || a - b);
    const [company, rest] = [order.slice(0, POOL - 1).sort((a, b) => a - b), order.slice(POOL - 1).sort((a, b) => a - b)];
    const apart = (i: number): number => Math.min(...company.map((j) => difference(looks[i]!, looks[j]!)));
    shown = [...company, rest.reduce((a, b) => (apart(b) > apart(a) ? b : a))];
  }
  for (const i of good) if (!shown.includes(i)) aside[i] = lacks(false, i) ?? 'spare';
  return { shown, aside };
}

const LEAST_BAD: Reason[] = ['plain', 'twin', 'pale', 'dark', 'noisy', 'lost', 'flat']; // what is only not looked for comes before them all

/** Fill a pool that stayed too small with the nearest candidates. */
export function fill({ shown, aside }: Sorted): Sorted {
  const rest = Object.keys(aside).map(Number);
  rest.sort((a, b) => LEAST_BAD.indexOf(aside[a]!) - LEAST_BAD.indexOf(aside[b]!) || a - b);
  const all = [...shown, ...rest].slice(0, POOL);
  return { shown: all, aside: Object.fromEntries(Object.entries(aside).filter(([i]) => !all.includes(Number(i)))) };
}

const TOGETHER = 24; // images measured at once

/** How images look, each with its own photos. */
export async function looks(images: { tree: Tree; photos: string[] }[]): Promise<Look[]> {
  const found: Look[] = [];
  const sets = new Map<string, number[]>();
  images.forEach(({ photos }, i) => sets.set(photos.join(), [...(sets.get(photos.join()) ?? []), i]));
  for (const all of sets.values()) {
    const { photos } = images[all[0]!]!;
    await Promise.all(photos.map(load));
    for (let n = 0; n < all.length; n += TOGETHER) {
      const some = all.slice(n, n + TOGETHER);
      survey(drawing(photos), some.map((i) => images[i]!.tree), 0, 0.75).looks.forEach((look, k) => (found[some[k]!] = look));
      await new Promise((done) => setTimeout(done)); // the page goes on
    }
  }
  return found;
}

/** What someone looks for, and who judges what cannot be measured, from small pictures of the images. */
export type Wishes = { criteria: Criterion[]; eye?: (pictures: Record<number, string>) => Promise<Marks> };

/** Draw the candidates very small and sort them. */
export async function sort(trees: Tree[], photos: string[], off: string[] = [], { criteria, eye }: Wishes = { criteria: [] }): Promise<Sorted> {
  await Promise.all(photos.map(load));
  const shape = 1 / (await ratio(photos));
  const { looks, known } = survey(drawing(photos), trees, photos.length, shape);
  const first = choose(looks, off, known, criteria); // an image that is only a photo again is a twin of it
  if (!eye) return first;
  // the eye is shown only what the checks and the measures let through
  const places = looks.map((_, i) => i).filter((i) => first.shown.includes(i) || first.aside[i] === 'spare' || criteria.some((c) => !c.always && first.aside[i] === `not:${c.lacking}`));
  return places.length ? choose(looks, off, known, criteria, await eye(pictures(trees, places, photos, 1 / shape))) : first;
}

const AREA = 224 * 172; // of a picture the eye is shown
const ACROSS = 8;

/** Small pictures of some of the images, as JPEG files in base 64. */
function pictures(trees: Tree[], places: number[], photos: string[], ratio: number): Record<number, string> {
  const width = even(Math.sqrt(AREA * ratio));
  const height = even(width / ratio);
  const e = drawing(photos);
  e.sheet(places.map((i) => trees[i]!), width, height, ACROSS);
  const one = document.createElement('canvas');
  Object.assign(one, { width, height });
  const g = one.getContext('2d')!;
  return Object.fromEntries(
    places.map((place, n) => {
      // a sheet begins at its bottom row
      g.drawImage(e.canvas, (n % ACROSS) * width, e.canvas.height - (Math.floor(n / ACROSS) + 1) * height, width, height, 0, 0, width, height);
      return [place, one.toDataURL('image/jpeg', 0.85).split(',')[1]!];
    }),
  );
}

/** One image as Claude is shown it, to find it a name. */
export const picture = (tree: Tree): string => pictures([tree], [0], [], SHAPE)[0]!;

/** One image very small, as RGBA rows. */
export async function pixels(tree: Tree, photos: string[]): Promise<Uint8Array> {
  await Promise.all(photos.map(load));
  const e = drawing(photos);
  e.sheet([tree], 48, 36, 1);
  return e.read(1, 48, 36, 1)[0]!;
}

/** One image as a square of RGBA rows, from its bottom one. */
export async function square(tree: Tree, photos: string[], size: number): Promise<Uint8Array> {
  await Promise.all(photos.map(load));
  const e = drawing(photos);
  e.large(tree, size, size);
  return e.read(1, size, size, 1)[0]!;
}

/** A few colours from each image, for the rungs of the helix. */
export function coloursOf(images: HTMLCanvasElement[]): string[] {
  const small = document.createElement('canvas');
  Object.assign(small, { width: 3, height: 1 });
  const g = small.getContext('2d', { willReadFrequently: true })!;
  return images.flatMap((image) => {
    g.drawImage(image, 0, 0, 3, 1);
    const p = g.getImageData(0, 0, 3, 1).data;
    return [0, 4, 8].map((i) => `rgb(${p[i]} ${p[i + 1]} ${p[i + 2]})`);
  });
}

/** The ground: water lit from above, written in Imogene's own language. */
export function ground(): string {
  const web: Tree = ['at', ['cells', 2.2, 5], ['warp', ['here'], ['noise', 1.2, 3], ['noise', 1.2, 4]]];
  const deep: Tree = ['dissolve', { rgb: [0.035, 0.085, 0.19] }, { rgb: [0.085, 0.33, 0.41] }, ['mul', ['y'], ['y']]];
  const water: Tree = ['free', ['dissolve', deep, { rgb: [0.42, 0.78, 0.74] }, ['mul', ['mul', ['y'], 0.3], ['power', web, 3]]]];
  const e = drawing([]);
  e.sheet([water], 1600, 1000, 1);
  const c = document.createElement('canvas');
  Object.assign(c, { width: 1600, height: 1000 });
  c.getContext('2d')!.drawImage(e.canvas, 0, 0);
  return `url(${c.toDataURL('image/webp', 0.92)})`;
}
