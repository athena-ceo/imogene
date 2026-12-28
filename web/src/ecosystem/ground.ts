// Copyright (c) 2026 Athena Decision Systems SAS. All rights reserved.
// The island the animals live on: its soil and its plants. Matter goes round and is never made or lost: soil feeds plants,
// plants feed animals, and all of them return to the soil. Only sunlight drives it.
import { chance, smooth } from '../world/land';
import type { Chance } from '../creatures/exact';
import { CELLS, type Country, WIDE } from './country';
import { clamp } from './genes';
import type { Laws } from './laws';

export { WIDE };
export const EVERY = 4; // plants are slow: they are worked out once in so many steps

const HALF_FED = 0.25; // the soil at which a plant grows at half its best
const WITHER = 0.0004; // the chance, a step, that a plant dies by itself
const ROT = 0.006;
const SEEP = 0.008; // how fast matter in the soil evens out
/** What of the ground changes as time passes, for its land only. */
export type Season = Record<(typeof LAYERS)[number], Float32Array>;
export const LAYERS = ['soil', 'plant', 'remains'] as const;

/** Soft hills of chance, from 0 to 1, by arithmetic that is the same everywhere. */
function hills(c: Chance, coarse: number): (x: number, y: number) => number {
  const n = Math.ceil(WIDE / coarse) + 2;
  const at = Float64Array.from({ length: n * n }, () => c());
  return (x, y) => {
    const [i, j] = [Math.floor(x / coarse), Math.floor(y / coarse)];
    const [u, v] = [smooth(0, 1, x / coarse - i), smooth(0, 1, y / coarse - j)];
    const row = (k: number): number => at[k * n + i]! * (1 - u) + at[k * n + i + 1]! * u;
    return row(j) * (1 - v) + row(j + 1) * v;
  };
}

const [SAND, MEADOW, ROCK, BUSHES] = [[0.2, 0.15], [0.35, 0.6], [0.85, 0.5], [0.6, 0.85]] as const;
/** The pattern of the ground of such a shade: how coarse, and how strong. */
export function woven(hue: number, thicket: boolean): [number, number] {
  const [a, b, t] = thicket ? [BUSHES, BUSHES, 0] : hue < 0.5 ? [SAND, MEADOW, clamp((hue - 0.12) / 0.38)] : [MEADOW, ROCK, clamp((hue - 0.5) / 0.38)];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export class Ground {
  readonly land = new Uint8Array(CELLS);
  /** The colour of the bare ground, which never changes: what a coat can blend into. */
  readonly hue = new Float64Array(CELLS);
  /** Its pattern, in the terms of a coat: fine and even on sand, dappled in a meadow or under bushes, blotched on rock. */
  readonly coarse = new Float64Array(CELLS);
  readonly strong = new Float64Array(CELLS);
  /** How well things grow there. */
  readonly good = new Float64Array(CELLS);
  readonly thicket = new Uint8Array(CELLS);
  readonly soil = new Float64Array(CELLS);
  readonly plant = new Float64Array(CELLS);
  readonly remains = new Float64Array(CELLS);
  readonly cells: number[] = [];
  constructor(seed: number, private readonly laws: Laws, country: Country) {
    const c = chance(seed);
    const [bushes, meadows] = [hills(c, 7), hills(c, 12)];
    // a small island is a green one: otherwise it would feed too few for hunters to live on
    const lush = clamp(laws.wide / country.land.reduce((n, v) => n + v, 0), 1, 2);
    for (let k = 0; k < CELLS; k++) {
      if (!country.land[k]) continue;
      const [x, y] = [k % WIDE, Math.floor(k / WIDE)];
      this.land[k] = 1;
      this.cells.push(k);
      this.hue[k] = country.hue[k]!;
      this.thicket[k] = bushes(x, y) > 0.68 ? 1 : 0;
      [this.coarse[k], this.strong[k]] = woven(this.hue[k]!, this.thicket[k] === 1);
      this.good[k] = lush * (1 + laws.uneven * clamp((meadows(x, y) - 0.5) * 3, -1, 1)) * (this.thicket[k] ? 0.6 : 1);
      this.plant[k] = 0.3 + 0.3 * c();
      this.soil[k] = Math.max(0, laws.rich - this.plant[k]!);
    }
  }

  /** As it is now, to come back to. It loses nothing just after `settle`. */
  save(): Season {
    const layer = (l: Float64Array): Float32Array => Float32Array.from(this.cells, (k) => l[k]!);
    return { soil: layer(this.soil), plant: layer(this.plant), remains: layer(this.remains) };
  }
  restore(season: Season): void {
    for (const l of LAYERS) this.cells.forEach((k, i) => (this[l][k] = season[l][i]!));
  }
  /** Every number is brought to one that takes half the room. */
  settle(): void {
    for (const l of LAYERS) for (const k of this.cells) this[l][k] = Math.fround(this[l][k]!);
  }

  at(x: number, y: number): number {
    return Math.floor(y) * WIDE + Math.floor(x);
  }
  dry(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < WIDE && y < WIDE && this.land[this.at(x, y)] === 1;
  }
  /** Everything there is, animals apart. */
  total(): number {
    let sum = 0;
    for (const k of this.cells) sum += this.soil[k]! + this.plant[k]! + this.remains[k]!;
    return sum;
  }
  greenery(): number {
    let sum = 0;
    for (const k of this.cells) sum += this.plant[k]!;
    return sum / this.cells.length;
  }

  grow(c: Chance): void {
    const { cells, soil, plant, remains, land } = this;
    for (const k of cells) {
      const p = plant[k]!;
      const grown = Math.min(soil[k]!, this.laws.growth * EVERY * this.good[k]! * p * (1 - p) * (soil[k]! / (soil[k]! + HALF_FED)));
      plant[k] = p + grown;
      soil[k] = soil[k]! - grown;
      if (c() < WITHER * EVERY) this.graze(k, 1, 0);
      const rotten = remains[k]! * ROT * EVERY;
      remains[k] = remains[k]! - rotten;
      soil[k] = soil[k]! + rotten;
      for (const next of [k + 1, k + WIDE])
        if (land[next]) {
          const flow = (soil[k]! - soil[next]!) * SEEP * EVERY;
          soil[k] = soil[k]! - flow;
          soil[next] = soil[next]! + flow;
        }
    }
  }

  /** Takes up to so much of the plant. The part that is used is returned, and the rest falls to the soil. */
  graze(k: number, most: number, used: number): number {
    const bite = Math.min(most, Math.max(0, this.plant[k]! - this.laws.root));
    this.plant[k] = this.plant[k]! - bite;
    this.soil[k] = this.soil[k]! + bite * (1 - used);
    return bite * used;
  }
  /** The same, of the dead. */
  scavenge(k: number, most: number, used: number): number {
    const bite = Math.min(most, this.remains[k]!);
    this.remains[k] = this.remains[k]! - bite;
    this.soil[k] = this.soil[k]! + bite * (1 - used);
    return bite * used;
  }
}
