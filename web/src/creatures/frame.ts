// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The frame of a portrait, after the panels of Alphonse Mucha: an arch, a border made of the creature's own image, curves
// that whip round the corners, and its name on a shell.
import { paint } from '../studio';
import type { Cloth } from './garden';

export const SIZE = { w: 1200, h: 1500 };
const [GOLD, DARK, SHELL] = ['#e2b45c', '#2a0f0a', '#f3d9c4'];
const SIDE = 84;
const FOOT = 226;
const [LETTERS, NAME] = [92, 880]; // how tall the letters of a name are, unless it is wider than this
const ARCH = 400; // how high the sides go before they turn

/** The opening, through which the creature is seen. */
function opening(grow = 0): Path2D {
  const { w, h } = SIZE;
  const [l, r, b, t] = [SIDE - grow, w - SIDE + grow, h - FOOT + grow, 66 - grow];
  const p = new Path2D();
  p.moveTo(l, b);
  p.lineTo(l, ARCH);
  p.bezierCurveTo(l, 190, 300, t, w / 2, t);
  p.bezierCurveTo(w - 300, t, r, 190, r, ARCH);
  p.lineTo(r, b);
  p.closePath();
  return p;
}

const tendril = (g: CanvasRenderingContext2D): void => {
  // drawn for the top left corner, in from its corner
  const vine = (points: number[], wide: number): void => {
    const p = new Path2D();
    p.moveTo(points[0]!, points[1]!);
    for (let i = 2; i < points.length; i += 6) p.bezierCurveTo(...(points.slice(i, i + 6) as [number, number, number, number, number, number]));
    for (const [colour, much] of [[DARK, 9], [GOLD, 0]] as const) {
      g.strokeStyle = colour;
      g.lineWidth = wide + much;
      g.stroke(p);
    }
  };
  const leaf = (x: number, y: number, turn: number, long: number): void => {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    const p = new Path2D();
    p.moveTo(0, 0);
    p.bezierCurveTo(long * 0.3, -long * 0.42, long * 0.8, -long * 0.3, long, 0);
    p.bezierCurveTo(long * 0.7, long * 0.16, long * 0.3, long * 0.2, 0, 0);
    g.fillStyle = GOLD;
    g.strokeStyle = DARK;
    g.lineWidth = 9;
    g.stroke(p);
    g.fill(p);
    g.restore();
  };
  vine([42, 640, 34, 420, 70, 250, 190, 160, 260, 108, 330, 150, 300, 205, 276, 246, 220, 226, 236, 190], 9);
  vine([60, 330, 40, 200, 90, 80, 210, 62, 290, 50, 340, 80, 420, 46], 7);
  vine([48, 520, 130, 440, 128, 340, 88, 318, 60, 304, 42, 336, 66, 352], 6);
  leaf(150, 194, -2.2, 84);
  leaf(214, 62, 0.75, 74);
  leaf(52, 440, -0.9, 60);
  leaf(420, 46, -0.12, 66);
};

/** Painted on a canvas, clear where the creature is seen. `cloth` is the image that the border is made of. */
function frame(canvas: HTMLCanvasElement, cloth: HTMLCanvasElement, name: string): void {
  const { w, h } = SIZE;
  Object.assign(canvas, { width: w, height: h });
  const g = canvas.getContext('2d')!;
  g.lineCap = g.lineJoin = 'round';
  g.drawImage(cloth, 0, 0, w, h);
  g.fillStyle = 'rgb(20 8 22 / .34)';
  g.fillRect(0, 0, w, h);
  // a mosaic along the arch
  g.save();
  g.setLineDash([26, 8]);
  g.lineCap = 'butt';
  g.lineWidth = 26;
  g.strokeStyle = SHELL;
  g.stroke(opening(18));
  g.restore();
  for (const [grow, wide, colour] of [[34, 10, DARK], [34, 5, GOLD], [3, 14, DARK], [3, 7, GOLD]] as const) {
    g.lineWidth = wide;
    g.strokeStyle = colour;
    g.stroke(opening(grow));
  }
  g.fillStyle = '#000';
  g.globalCompositeOperation = 'destination-out';
  g.fill(opening());
  g.globalCompositeOperation = 'source-over';
  for (const [x, sx] of [[0, 1], [w, -1]] as const) {
    g.save();
    g.translate(x, 0);
    g.scale(sx, 1);
    tendril(g);
    g.restore();
  }
  // the shell that carries the name
  const [cx, top, foot] = [w / 2, h - FOOT - 26, h - 40];
  const p = new Path2D();
  p.moveTo(cx, top);
  for (const s of [1, -1] as const) {
    if (s < 0) p.moveTo(cx, top);
    p.bezierCurveTo(cx + s * 210, top - 6, cx + s * 330, top + 52, cx + s * 470, top + 40);
    p.bezierCurveTo(cx + s * 548, top + 34, cx + s * 562, top + 128, cx + s * 494, top + 138);
    p.bezierCurveTo(cx + s * 420, top + 150, cx + s * 400, foot, cx, foot);
  }
  for (const [colour, wide] of [[DARK, 26], [GOLD, 14]] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.stroke(p);
  }
  g.fillStyle = SHELL;
  g.fill(p);
  g.fillRect(cx - 2, top + 2, 4, foot - top - 4);
  g.textAlign = 'center';
  g.fillStyle = DARK;
  const font = (size: number): string => `400 ${size}px Federo`;
  g.font = font(LETTERS);
  const size = Math.min(LETTERS, (LETTERS * NAME) / g.measureText(name).width);
  g.font = font(size);
  g.textBaseline = 'middle';
  g.fillText(name, cx, top + 92);
  g.strokeStyle = DARK;
  g.lineWidth = 6;
  g.strokeRect(3, 3, w - 6, h - 6);
}

/** The frame of whoever wears `skin`, under a name. */
export async function frameOf(canvas: HTMLCanvasElement, skin: Cloth, name: string, gone: AbortSignal): Promise<void> {
  const cloth = document.createElement('canvas');
  await Promise.all([paint(cloth, skin.tree, SIZE.w / 2, SIZE.h / 2, skin.urls), document.fonts.load(`${LETTERS}px Federo`)]);
  if (!gone.aborted) frame(canvas, cloth, name);
}

/** A picture in its frame, as it is kept. */
export function framed(picture: HTMLCanvasElement, frame: HTMLCanvasElement): Promise<Blob> {
  const c = Object.assign(document.createElement('canvas'), { width: SIZE.w, height: SIZE.h });
  const g = c.getContext('2d')!;
  for (const layer of [picture, frame]) g.drawImage(layer, 0, 0, SIZE.w, SIZE.h);
  return new Promise((done, failed) => c.toBlob((b) => (b ? done(b) : failed(new Error('the portrait was not drawn'))), 'image/jpeg', 0.92));
}
