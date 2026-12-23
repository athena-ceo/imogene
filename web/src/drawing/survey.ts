// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// Candidates are drawn very small and measured, before anyone sees them.
import { FINER, type Look, maps, measure, pieces, showing } from './checks';
import type { Engine } from './engine';
import type { Tree } from './plan';

const WIDTH = 48;
const COLUMNS = 8;

/** How the candidates look, and the photos themselves, given how many there are and their height for a width of 1. */
export function survey(engine: Engine, trees: Tree[], photos: number, shape: number): { looks: Look[]; known: Look[] } {
  const height = Math.max(2, 2 * Math.round((WIDTH * shape) / 2));
  const draw = (some: Tree[], times: number): Uint8Array[] => {
    engine.sheet(some, WIDTH * times, height * times, COLUMNS);
    return engine.read(some.length, WIDTH * times, height * times, COLUMNS);
  };
  const look = (some: Tree[]): Look[] => draw(some, 1).map((p) => measure(p, WIDTH, height));
  if (!photos) return { looks: look(trees), known: [] };
  const plain: Tree[] = ['photo', 'photo2'].slice(0, photos).map((p) => ['free', ['look', [p]]]);
  const fine = (some: Tree[]) => draw(some, FINER).map((p) => maps(p, WIDTH, height));
  const sought = fine(plain).map(pieces);
  const seen = fine(trees).map((image) => Math.max(...sought.map((photo) => showing(image, photo))));
  return { looks: look(trees).map((l, i) => ({ ...l, photo: seen[i]! })), known: look(plain) };
}
