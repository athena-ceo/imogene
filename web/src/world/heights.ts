// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// From the dots of an image to heights. Nothing here draws.
import type { Field } from './land';

/** The dots of a square, `level` giving that of each, softened so that the 256 levels of an image do not show as steps. */
export function softened(size: number, level: (k: number) => number): Field {
  let now = Float32Array.from({ length: size * size }, (_, i) => level(i * 4) / 255);
  const at = (v: Float32Array, x: number, y: number): number => v[Math.min(size - 1, Math.max(0, y)) * size + Math.min(size - 1, Math.max(0, x))]!;
  for (let pass = 0; pass < 6; pass++)
    now = now.map((_, i) => {
      const [x, y] = [i % size, Math.floor(i / size)];
      let sum = 0;
      for (let k = -2; k <= 2; k++) sum += pass % 2 ? at(now, x, y + k) : at(now, x + k, y);
      return sum / 5;
    });
  return (x, y) => {
    const [u, v] = [x, y].map((w) => ((w + 1) / 2) * (size - 1)) as [number, number];
    const [i, j, fx, fy] = [Math.floor(u), Math.floor(v), u % 1, v % 1];
    return (at(now, i, j) * (1 - fx) + at(now, i + 1, j) * fx) * (1 - fy) + (at(now, i, j + 1) * (1 - fx) + at(now, i + 1, j + 1) * fx) * fy;
  };
}

/** An image as heights, high where it looks light. It lies on the ground as on a table: its top is the far side, to the north.
 * Its dots are read from its bottom row. */
export function lightness(dots: Uint8Array, size: number): Field {
  const up = softened(size, (k) => 0.299 * dots[k]! + 0.587 * dots[k + 1]! + 0.114 * dots[k + 2]!);
  return (x, y) => up(x, -y);
}
