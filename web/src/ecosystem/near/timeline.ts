// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The whole history in one strip: how many grazers and hunters there were, on one scale, and the moment one is at.
import type { Words } from '../../words';
import type { Chronicle, Mark } from '../chronicle';

const [INK, SOFT] = ['#f3d9c4', '#b9cfc4'];
/** What an animal lives on, as a colour. */
export const [GRAZERS, HUNTERS] = ['#35a0c8', '#ee6a4d'];
const FONT = "16px 'Alegreya Sans',sans-serif";

/** The canvas at the size it is shown, ready to be drawn in its own pixels. */
function ready(canvas: HTMLCanvasElement): { c: CanvasRenderingContext2D; w: number; h: number } {
  const [w, h, dense] = [canvas.clientWidth, canvas.clientHeight, devicePixelRatio];
  if (canvas.width !== Math.round(w * dense) || canvas.height !== Math.round(h * dense)) [canvas.width, canvas.height] = [Math.round(w * dense), Math.round(h * dense)];
  const c = canvas.getContext('2d')!;
  c.setTransform(dense, 0, 0, dense, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}

export function timeline(canvas: HTMLCanvasElement, all: Chronicle, at: number, words: Words['life'], nameOf: (line: number) => string): void {
  const { c, w, h } = ready(canvas);
  const { pages } = all;
  if (!pages.length) return;
  const [top, foot] = [20, h - 3];
  const most = Math.max(200, ...pages.map((p) => p.census.count.grazers + p.census.count.both));
  const x = (tick: number): number => (tick / Math.max(1, all.now)) * w;
  const y = (n: number): number => foot - (n / most) * (foot - top);
  c.font = FONT;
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
    c.fillText(said, at, 13);
    room = at - 14;
  }
  c.fillStyle = INK;
  c.fillRect(Math.min(w - 2, x(at) - 1), top - 6, 2, foot - top + 6);
  c.beginPath();
  c.arc(Math.max(6, Math.min(w - 6, x(at))), top, 6, 0, 7);
  c.fill();
}
