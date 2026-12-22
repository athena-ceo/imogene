// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// A turning double helix for the moments when something takes a while. Its rungs carry the colours of the images concerned.

type Bar = { from: [number, number]; to: [number, number]; depth: number; width: number; colour: string };

const STRANDS = ['#7f9b63', '#ee6a4d'];
const GROOVE = 2.5; // the strands are not opposite each other: one groove is wider, as in the real molecule
const TURNS = 1.75;
const STEPS = 72;
const RUNGS = 17;

/** The helix at one moment, as bars from back to front. Across runs from -1 to 1, down from 0 to 1, depth from -1 to 1. */
export function helix(turn: number, colours: string[]): Bar[] {
  const at = (strand: number, down: number): [number, number, number] => {
    const angle = turn + down * TURNS * 2 * Math.PI + strand * GROOVE;
    return [Math.sin(angle), down, Math.cos(angle)];
  };
  const bar = (a: [number, number, number], b: [number, number, number], width: number, colour: string): Bar => ({
    from: [a[0], a[1]],
    to: [b[0], b[1]],
    depth: (a[2] + b[2]) / 2,
    width,
    colour,
  });
  const bars: Bar[] = [];
  for (const strand of [0, 1]) {
    for (let i = 0; i < STEPS; i++) bars.push(bar(at(strand, i / STEPS), at(strand, (i + 1) / STEPS), 1, STRANDS[strand]!));
  }
  for (let i = 0; i < RUNGS; i++) {
    const [a, b] = [at(0, (i + 0.5) / RUNGS), at(1, (i + 0.5) / RUNGS)];
    const middle: [number, number, number] = [(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2];
    [a, b].forEach((end, k) => bars.push(bar(end, middle, 0.7, colours[(2 * i + k) % colours.length] ?? STRANDS[k]!)));
  }
  return bars.sort((a, b) => a.depth - b.depth);
}

/** Turn a helix in a canvas until the returned function is called. It stands still for people who prefer less motion. */
export function spin(canvas: HTMLCanvasElement, colours: string[]): () => void {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = canvas.getContext('2d')!;
  let frame = 0;
  const draw = (time: number): void => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const scale = Math.min(2, devicePixelRatio);
    Object.assign(canvas, { width: w * scale, height: h * scale });
    g.scale(scale, scale);
    g.lineCap = 'round';
    const thick = w * 0.075;
    const x = (v: number): number => w / 2 + v * (w / 2 - thick);
    const y = (v: number): number => thick + v * (h - 2 * thick);
    for (const b of helix(still ? 0.6 : time / 900, colours)) {
      const near = (b.depth + 1) / 2;
      g.lineWidth = thick * b.width * (0.55 + 0.45 * near);
      // farther is deeper in the water; mixed rather than transparent, or the joints would show
      g.strokeStyle = `color-mix(in oklab, ${b.colour} ${Math.round(42 + 58 * near)}%, #0a1a30)`;
      g.beginPath();
      g.moveTo(x(b.from[0]), y(b.from[1]));
      g.lineTo(x(b.to[0]), y(b.to[1]));
      g.stroke();
    }
    if (!still) frame = requestAnimationFrame(draw);
  };
  frame = requestAnimationFrame(draw);
  return () => cancelAnimationFrame(frame);
}
