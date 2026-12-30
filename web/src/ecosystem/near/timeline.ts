// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole history in one strip, and the moment one is at: how many grazers and hunters there were, on one scale, or what one
// family wore, as wide as it was large.
import type { Words } from '../../words';
import type { Cloth } from '../../creatures/garden';
import { type Chronicle, EACH, type Mark } from '../chronicle';
import type { Fashion } from './living';

const [INK, SOFT] = ['#f3d9c4', '#b9cfc4'];
/** What an animal lives on, as a colour. */
export const [GRAZERS, HUNTERS] = ['#35a0c8', '#ee6a4d'];
export const [REEFS, RUINS] = ['#f0cf8e', '#8d8f8c'];
const FONT = "16px 'Alegreya Sans',sans-serif";
const STRIP = 20; // pixels for the reefs, at the foot
const [TOP, SAID] = [20, 13]; // where the drawing begins, and the line that is written above it

/** The canvas at the size it is shown, ready to be drawn in its own pixels. */
function ready(canvas: HTMLCanvasElement): { c: CanvasRenderingContext2D; w: number; h: number } {
  const [w, h, dense] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio];
  if (canvas.width !== Math.round(w * dense) || canvas.height !== Math.round(h * dense)) [canvas.width, canvas.height] = [Math.round(w * dense), Math.round(h * dense)];
  const c = canvas.getContext('2d')!;
  c.setTransform(dense, 0, 0, dense, 0, 0);
  c.clearRect(0, 0, w, h);
  c.font = FONT;
  return { c, w, h };
}

export function timeline(canvas: HTMLCanvasElement, all: Chronicle, at: number, words: Words['life'], nameOf: (line: number) => string): void {
  const { c, w, h } = ready(canvas);
  const { pages } = all;
  if (!pages.length) return;
  const [top, foot] = [TOP, h - 5 - STRIP];
  const most = Math.max(200, ...pages.map((p) => p.census.count.grazers + p.census.count.both));
  const x = along(all, w);
  const y = (n: number): number => foot - (n / most) * (foot - top);
  c.lineWidth = 2;
  c.lineJoin = 'round';
  const step = Math.max(1, Math.floor(pages.length / w));
  for (const [colour, value] of [[GRAZERS, (p: (typeof pages)[number]) => p.census.count.grazers + p.census.count.both], [HUNTERS, (p: (typeof pages)[number]) => p.census.count.hunters]] as const) {
    c.beginPath();
    pages.forEach((p, k) => (k % step === 0 || k === pages.length - 1) && c.lineTo(x(p.tick), y(value(p))));
    c.strokeStyle = colour;
    c.stroke();
    c.lineTo(x(all.now), foot);
    c.lineTo(x(pages[0]!.tick), foot);
    c.globalAlpha = 0.22;
    c.fillStyle = colour;
    c.fill();
    c.globalAlpha = 1;
  }
  // the reefs are few beside the animals, so they have a strip and a scale of their own: the living, and the ruins on them
  const tallest = Math.max(12, ...pages.map((p) => p.census.reefs.living + p.census.reefs.ruins));
  const high = (n: number): number => h - 2 - (n / tallest) * STRIP;
  for (const [colour, value] of [[RUINS, (p: (typeof pages)[number]) => p.census.reefs.living + p.census.reefs.ruins], [REEFS, (p: (typeof pages)[number]) => p.census.reefs.living]] as const) {
    c.beginPath();
    c.moveTo(x(pages[0]!.tick), h - 2);
    pages.forEach((p, k) => (k % step === 0 || k === pages.length - 1) && c.lineTo(x(p.tick), high(value(p))));
    c.lineTo(x(all.now), h - 2);
    c.fillStyle = colour;
    c.fill();
  }
  // what changed the island for good is said where there is room for it, the latest first
  let room = w;
  const marks = new Map<string, { what: Mark['what']; tick: number; names: string[] }>();
  for (const m of all.marks.toReversed()) {
    const key = `${m.what} ${m.tick}`;
    if (!marks.has(key)) marks.set(key, { what: m.what, tick: m.tick, names: [] });
    if (m.what !== 'hunters') marks.get(key)!.names.unshift(nameOf(m.line));
  }
  for (const m of marks.values()) {
    const said = words.marks[m.what](m.names);
    const [from, wide] = [x(m.tick), c.measureText(said).width];
    c.fillStyle = SOFT;
    c.globalAlpha = 0.5;
    c.fillRect(Math.min(w - 1, from), top - 4, 1, foot - top + 4);
    c.globalAlpha = 1;
    const at = Math.min(room - wide, from);
    if (at < 0 || from - at > wide) continue;
    c.fillText(said, at, SAID);
    room = at - 14;
  }
  here(c, x(at), w, h - 2);
}

const along = (all: Chronicle, w: number) => (tick: number): number => (tick / Math.max(1, all.now)) * w;
/** The moment one is at. */
function here(c: CanvasRenderingContext2D, x: number, w: number, foot: number): void {
  c.fillStyle = INK;
  c.fillRect(Math.min(w - 2, x - 1), TOP - 6, 2, foot - TOP + 6);
  c.beginPath();
  c.arc(Math.max(6, Math.min(w - 6, x)), TOP, 6, 0, 7);
  c.fill();
}

export const TILE = 128; // pixels that a skin takes along a ribbon, and as many the other way round
const [THIN, BLEND] = [4, 24]; // a ribbon at its narrowest, and where one skin gives way to the next

/** A ribbon of what a family wore. `tile` draws a skin, with its reverse so that it goes on without a seam, once it is there. */
export function ribbon(canvas: HTMLCanvasElement, family: readonly Fashion[], all: Chronicle, at: number, words: Words['life'], tile: (skin: Cloth) => HTMLCanvasElement | undefined): void {
  const { c, w, h } = ready(canvas);
  const foot = h - 3;
  const x = along(all, w);
  const middle = (TOP + foot) / 2;
  const most = Math.max(...family.map((f) => f.many));
  const half = (f: Fashion): number => THIN + ((foot - TOP) / 2 - THIN) * (f.many / most);
  const stretches: Fashion[][] = [];
  for (const f of family) {
    const last = stretches.at(-1)?.at(-1);
    if (last?.skin.id === f.skin.id) stretches.at(-1)!.push(f);
    else stretches.push([...(last ? [last] : []), f]); // with no gap between them
  }
  const filled = (skin: Cloth): CanvasPattern | string => {
    const drawn = tile(skin);
    const pattern = drawn && c.createPattern(drawn, 'repeat');
    if (!pattern) return SOFT;
    pattern.setTransform(new DOMMatrix().translate(0, middle).scale((2 * TILE) / drawn.width));
    return pattern;
  };
  let before: CanvasPattern | string | null = null;
  for (const some of stretches) {
    const outline = new Path2D();
    const edge = some.map((f) => [x(f.tick), half(f)] as const);
    const [from] = edge[0]!;
    outline.moveTo(Math.max(0, x(some[0]!.tick - EACH)), middle);
    for (const [px, r] of edge) outline.lineTo(px, middle - r);
    for (const [px, r] of edge.toReversed()) outline.lineTo(px, middle + r);
    outline.closePath();
    c.fillStyle = filled(some.at(-1)!.skin);
    const own = c.fillStyle;
    c.fill(outline);
    if (before) {
      c.save();
      c.clip(outline);
      c.fillStyle = before;
      for (let k = 0; k < BLEND; k++) {
        c.globalAlpha = 1 - k / BLEND;
        c.fillRect(from + k, TOP, 1, foot - TOP);
      }
      c.restore();
    }
    before = own;
  }
  c.fillStyle = SOFT;
  c.textAlign = 'right';
  c.fillText(words.today, w, SAID);
  c.textAlign = 'left';
  const start = x(family[0]?.tick ?? 0);
  if (start + c.measureText(words.landing).width + 14 < w - c.measureText(words.today).width) c.fillText(words.landing, start, SAID);
  here(c, x(at), w, foot);
}
