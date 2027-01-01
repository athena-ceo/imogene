// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The chemical signal of Turing, and of Gray and Scott, on a sheet whose edges meet: folds as on a brain coral, or spots as on a star coral.
import { chance } from '../creatures/exact';

/** `feed` and `spots` lead from folds to lone spots. Each place gets 0 to 1. */
export function signal(wide: number, seed: number, feed: number, spots: number, grain: number, times = 3200): Float32Array {
  const c = chance(seed);
  const n = wide * wide;
  let [U, V, U2, V2] = [new Float32Array(n).fill(1), new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let s = 0; s < n / 90; s++) {
    const [x, y] = [Math.floor(c() * wide), Math.floor(c() * wide)];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) V[((y + j) % wide) * wide + ((x + i) % wide)] = 0.5;
  }
  const kill = 0.0573 + (feed - 0.03) * 0.17 + spots * 0.0055;
  const [du, dv] = [0.2 * grain, 0.1 * grain];
  for (let r = 0; r < times; r++) {
    for (let y = 0; y < wide; y++) {
      const row = y * wide;
      const up = ((y + wide - 1) % wide) * wide;
      const down = ((y + 1) % wide) * wide;
      for (let x = 0; x < wide; x++) {
        const i = row + x;
        const l = x ? i - 1 : row + wide - 1;
        const k = x + 1 < wide ? i + 1 : row;
        const u = U[i]!;
        const v = V[i]!;
        const eats = u * v * v;
        U2[i] = u + du * (U[l]! + U[k]! + U[up + x]! + U[down + x]! - 4 * u) - eats + feed * (1 - u);
        V2[i] = v + dv * (V[l]! + V[k]! + V[up + x]! + V[down + x]! - 4 * v) + eats - (kill + feed) * v;
      }
    }
    const [u, v] = [U, V];
    [U, V, U2, V2] = [U2, V2, u, v];
  }
  const most = V.reduce((m, v) => Math.max(m, v), 0.05);
  return V.map((v) => v / most);
}
/** The signal between its places. */
export function read(s: Float32Array, wide: number, x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j];
  const at = (p: number, q: number): number => s[(((q % wide) + wide) % wide) * wide + (((p % wide) + wide) % wide)]!;
  return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
