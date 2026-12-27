// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The land of an island as its animals know it: where it is dry, and the colour of the bare ground. It is read once from
// the hills people walk on, whose heights can differ a little from one graphics card to the next, and is kept with the
// history: a history is only the same on the same country.
import { smooth } from '../world/land';
import { G, sq } from './genes';

export const WIDE = 176; // cells on a side, each a metre wide
export const CELLS = WIDE * WIDE;
export type Country = { land: Uint8Array; hue: Float64Array };

/** From cells to metres from the middle of the island, and back. */
export const metres = (v: number): number => v - WIDE / 2;
export const cells = (v: number): number => v + WIDE / 2;

export type Hills = { height: (x: number, z: number) => number; slope: (x: number, z: number) => number; blocked: (x: number, z: number) => boolean };
const DRY = 0.3; // metres above the sea
const STEEP = 1.1;

/** Pale sand near the water, meadows, then dark rock where it is steep or high. */
export function survey({ height, slope, blocked }: Hills): Country {
  const land = new Uint8Array(CELLS);
  const hue = new Float64Array(CELLS);
  for (let k = 0; k < CELLS; k++) {
    const [x, z] = [metres((k % WIDE) + 0.5), metres(Math.floor(k / WIDE) + 0.5)];
    const h = height(x, z);
    const steep = slope(x, z);
    if (h < DRY || steep > STEEP || blocked(x, z)) continue;
    land[k] = 1;
    hue[k] = Math.fround(0.12 + 0.38 * smooth(1.9, 3.1, h) + 0.38 * smooth(0.55, 0.8, steep));
  }
  return whole(land, hue);
}

/** Only the largest piece is kept: whoever was born on a ledge could never leave it. */
function whole(land: Uint8Array, hue: Float64Array): Country {
  const piece = new Int32Array(CELLS);
  let [best, most, n] = [0, 0, 0];
  for (let k = 0; k < CELLS; k++) {
    if (!land[k] || piece[k]) continue;
    n++;
    const found = [k];
    piece[k] = n;
    for (let i = 0; i < found.length; i++)
      for (const by of [1, -1, WIDE, -WIDE]) {
        const next = found[i]! + by;
        if (land[next] && !piece[next]) {
          piece[next] = n;
          found.push(next);
        }
      }
    if (found.length > most) [best, most] = [n, found.length];
  }
  const kept = land.map((_, k) => Number(piece[k] === best));
  return { land: kept, hue: hue.map((v, k) => (kept[k] ? v : 0)) };
}

const FAR = 90; // metres that weigh as much as the whole difference between sand and rock

/** Where those with such genes come ashore: on ground they are at home on, not far from where people land. */
export function ashore({ land, hue }: Country, genes: ArrayLike<number>, from: { x: number; y: number }): { x: number; y: number } {
  let [best, least] = [0, Infinity];
  for (let k = 0; k < CELLS; k++) {
    if (!land[k]) continue;
    const worse = Math.abs(hue[k]! - genes[G.taste]!) + Math.sqrt(sq((k % WIDE) + 0.5 - from.x) + sq(Math.floor(k / WIDE) + 0.5 - from.y)) / FAR;
    if (worse < least) [best, least] = [k, worse];
  }
  return { x: (best % WIDE) + 0.5, y: Math.floor(best / WIDE) + 0.5 };
}
