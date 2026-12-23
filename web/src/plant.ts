// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// How an evolution stands in the garden: a bud for each generation, its latest one in flower, as tall as it is old.
import type { Stem } from './api';

export type Spot = { id: string; x: number; y: number; size: number; last: boolean };

const BUD = 46;
const STEP = 78;
const LABEL = 86; // room under the ground for the name
const FLOWER = 34; // how much higher the flower stands

export function plant(stem: Stem[], name: string, width: number, height: number): { spots: Spot[]; paths: string[] } {
  const ground = height - LABEL;
  const flower = Math.min(150, width * 0.62);
  // a very old plant is no taller than the garden: its buds move closer
  const step = Math.min(STEP, (ground - BUD - FLOWER - flower / 2) / Math.max(1, stem.length - 1));
  const bud = Math.max(18, Math.min(BUD, step * 1.1));
  const lean = [...name].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  const spots = stem.map((s, n) => {
    const last = n === stem.length - 1;
    return {
      id: s.id,
      x: width / 2 + Math.sin(n * 1.25 + lean) * width * 0.13,
      y: ground - FLOWER - n * step - (last ? FLOWER : 0),
      size: last ? flower : bud,
      last,
    };
  });
  const at = new Map(spots.map((s) => [s.id, s]));
  const paths = spots.map((s, n) => {
    const from = at.get(stem[n]!.parent ?? '') ?? { x: width / 2, y: ground + 14 };
    const middle = (from.y + s.y) / 2;
    return `M${from.x} ${from.y}C${from.x} ${middle} ${s.x} ${middle} ${s.x} ${s.y}`;
  });
  return { spots, paths };
}
